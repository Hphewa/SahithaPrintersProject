// Backend/Controllers/SupplyOrderController.js
const mongoose = require("mongoose");
const SupplyOrder = require("../Model/SupplyOrder");
const RawMaterial = require("../Model/RawMaterial");
const Supplier = require("../Model/Supplier");
const SupplierMaterial = require("../Model/SupplierMaterial");

/** Utility */
function isId(x) {
  return mongoose.isValidObjectId(x);
}
function isLocked(status) {
  return status === "received" || status === "cancelled";
}

const ALL_STATUSES = ["pending", "confirmed", "delivered", "received", "cancelled"];
const IM_ALLOWED = ["received"]; // (kept for compatibility, but see updateStatus below)
const SUP_EDITABLE = ["confirmed", "delivered", "cancelled"];

/* ---------- helper: resolve the logged-in supplier's _id ---------- */
async function getSupplierIdFromReq(req) {
  const personId = req.user?._id; // set by auth middleware
  if (!personId) return null;
  const sup = await Supplier.findOne({ person_id: personId }).select("_id").lean();
  return sup?._id || null;
}

/* ---------- transition helpers ---------- */
function canSupplierTransition(from, to) {
  if (from === "pending" && (to === "confirmed" || to === "cancelled")) return true;
  if (from === "confirmed" && to === "delivered") return true;
  return false; // delivered/cancelled/received: terminal for supplier
}
function imCanSetReceived(from) {
  return from === "delivered";
}

/* ======================================================================
 * SUPPLIER-FACING ENDPOINTS  (requireRole('supplier') at routing layer)
 * ====================================================================== */

exports.listForSupplier = async (req, res) => {
  try {
    const supplierId = await getSupplierIdFromReq(req);
    if (!supplierId) return res.status(401).json({ message: "Unauthorized" });

    const page = Math.max(1, parseInt(req.query.page || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || "20", 10)));
    const skip = (page - 1) * limit;

    const filter = { supplier: supplierId };
    const qs = (req.query.status || "").trim();
    if (qs && ALL_STATUSES.includes(qs)) filter.status = qs;

    const [items, total] = await Promise.all([
      SupplyOrder.find(filter)
        .sort("-createdAt")
        .skip(skip)
        .limit(limit)
        .populate("material", "materialId name category")
        .populate("supplier", "name company_name")
        .populate("orderedBy", "usermail")
        .lean(),
      SupplyOrder.countDocuments(filter),
    ]);

    return res.json({
      meta: { page, limit, total, pages: Math.ceil(total / limit) },
      data: items,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/**
 * PUT /api/supply-orders/:id/supplier-status
 */
exports.supplierUpdateStatus = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const supplierId = await getSupplierIdFromReq(req);
    if (!supplierId) return res.status(401).json({ message: "Unauthorized" });

    // Ensure this order belongs to the logged-in supplier
    const doc = await SupplyOrder.findOne({ _id: id, supplier: supplierId });
    if (!doc) return res.status(404).json({ message: "Order not found for this supplier" });

    const status = (req.body?.status || "").trim();
    const etaDate = req.body?.etaDate ? new Date(req.body.etaDate) : null;

    if (!status && etaDate) {
      if (doc.status !== "confirmed")
        return res.status(400).json({ message: "ETA can only be updated while order is confirmed" });

      doc.supplierEtaDate = etaDate;
      doc.supplierEtaUpdatedAt = new Date();
      await doc.save();
    } else {
      if (!SUP_EDITABLE.includes(status)) {
        return res.status(403).json({ message: "Suppliers may set only confirmed/delivered/cancelled" });
      }

      if (!canSupplierTransition(doc.status, status)) {
        return res.status(400).json({ message: `Invalid transition ${doc.status} -> ${status}` });
      }

      if (doc.status === "pending" && status === "confirmed") {
        if (!etaDate) {
          return res.status(400).json({ message: "Confirming an order requires a delivery date (etaDate)" });
        }
        doc.status = "confirmed";
        doc.supplierEtaDate = etaDate;
        doc.supplierEtaUpdatedAt = new Date();
        doc.confirmedAt = new Date();
      }

      if (doc.status === "pending" && status === "cancelled") {
        doc.status = "cancelled";
      }

      if (doc.status === "confirmed" && status === "delivered") {
        doc.status = "delivered";
        doc.deliveredAt = new Date();
      }

      await doc.save();
    }

    const populated = await SupplyOrder.findById(doc._id)
      .populate("material", "materialId name category")
      .populate("supplier", "name company_name")
      .populate("orderedBy", "usermail");

    return res.json({ ok: true, data: populated });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/* ======================================================================
 * INVENTORY MANAGER ENDPOINTS  (requireRole('inventory_manager') at routing)
 * ====================================================================== */

/** GET: suppliers that can supply a given material */
exports.suppliersForMaterial = async (req, res) => {
  try {
    const materialId = req.params.materialId;
    if (!isId(materialId)) return res.status(400).json({ message: "Invalid materialId" });

    const links = await SupplierMaterial.find({ material: materialId, active: true })
      .populate("supplier", "name company_name person_id")
      .lean();

    const suppliers = links.map((l) => ({
      supplierId: l.supplier?._id,
      supplierName: l.supplier?.name || "",
      company_name: l.supplier?.company_name || "",
      price: l.price ?? null,
      leadTimeDays: l.leadTimeDays ?? null,
      minOrderQty: l.minOrderQty ?? null,
    }));

    return res.json({ data: suppliers });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/** POST: create supply order (IM) */
exports.create = async (req, res) => {
  try {
    const { materialId, supplierId, quantity, needDate, note } = req.body || {};

    if (!materialId || !supplierId || !quantity)
      return res.status(400).json({ message: "materialId, supplierId, quantity are required" });

    if (!isId(materialId) || !isId(supplierId))
      return res.status(400).json({ message: "Invalid IDs" });

    const [material, supplier] = await Promise.all([
      RawMaterial.findById(materialId).lean(),
      Supplier.findById(supplierId).lean(),
    ]);
    if (!material) return res.status(404).json({ message: "Raw material not found" });
    if (!supplier) return res.status(404).json({ message: "Supplier not found" });

    // verify the supplier actually supplies this material
    const link = await SupplierMaterial.findOne({
      supplier: supplierId,
      material: materialId,
      active: true,
    }).lean();
    if (!link)
      return res.status(400).json({ message: "Selected supplier does not supply this raw material" });

    const orderedBy = req.user?._id; // IM's person _id (from auth)
    if (!orderedBy) return res.status(401).json({ message: "Unauthorized" });

    const payload = {
      material: materialId,
      supplier: supplierId,
      quantity: Number(quantity),
      note: note || "",
      orderedBy,
    };
    if (needDate) payload.needDate = new Date(needDate);

    const doc = await SupplyOrder.create(payload);
    return res.status(201).json({ ok: true, data: doc });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/** GET: list ALL supply orders (IM) */
exports.list = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || "20", 10)));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      SupplyOrder.find({})
        .sort("-createdAt")
        .skip(skip)
        .limit(limit)
        .populate("material", "materialId name category")
        .populate("supplier", "name company_name")
        .populate("orderedBy", "usermail")
        .lean(),
      SupplyOrder.countDocuments({}),
    ]);

    return res.json({
      meta: { page, limit, total, pages: Math.ceil(total / limit) },
      data: items,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/** GET: single order (IM) */
exports.getOne = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const doc = await SupplyOrder.findById(id)
      .populate("material", "materialId name category")
      .populate("supplier", "name company_name")
      .populate("orderedBy", "usermail")
      .lean();
    if (!doc) return res.status(404).json({ message: "Supply order not found" });

    return res.json({ data: doc });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/**
 * POST /api/supply-orders/:id/receive
 * - Increments raw material stock
 * - Updates order.receivedQty, status, receivedAt
 * - Adds a small receipt entry (optional traceability)
 */
exports.receive = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const qty = Number(req.body?.qty || 0);
    const note = (req.body?.note || "").toString();
    const uom  = (req.body?.uom || "").toString();
    const personId = req.user?._id;

    if (!personId) return res.status(401).json({ message: "Unauthorized" });
    if (!(qty > 0)) return res.status(400).json({ message: "Positive qty required" });

    const order = await SupplyOrder.findById(id);
    if (!order) return res.status(404).json({ message: "Supply order not found" });

    if (order.status === "cancelled") {
      return res.status(400).json({ message: "Cannot receive a cancelled order" });
    }
    if (order.status !== "delivered") {
      return res.status(400).json({ message: "Can only receive after supplier delivered" });
    }

    const remaining = Math.max(0, Number(order.quantity) - Number(order.receivedQty || 0));
    if (remaining <= 0) {
      return res.status(400).json({ message: "Order already fully received" });
    }

    const delta = Math.min(remaining, qty);

    // 1) Increase stock
    await RawMaterial.updateOne({ _id: order.material }, { $inc: { quantity: delta } });

    // 2) Update order tallies + receipt
    order.receivedQty = Number(order.receivedQty || 0) + delta;
    const receipt = {
      receiptId: req.body?.receiptId || new mongoose.Types.ObjectId().toString(),
      receivedAt: new Date(),
      receivedBy: personId,
      note,
      items: [{ material: order.material, qtyBase: delta, uom }],
    };
    order.receipts = order.receipts || [];
    order.receipts.push(receipt);

    if (order.receivedQty >= order.quantity) {
      order.status = "received";
      order.receivedAt = new Date();
    }

    await order.save();

    const populated = await SupplyOrder.findById(order._id)
      .populate("material", "materialId name category")
      .populate("supplier", "name company_name")
      .populate("orderedBy", "usermail");

    return res.json({ ok: true, data: populated });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/**
 * PUT quick status (IM)
 * We now **disallow** toggling to 'received' here; use POST /:id/receive instead.
 */
exports.updateStatus = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const next = String(req.body?.status || "").trim();
    if (next === "received") {
      return res.status(400).json({ message: "Use POST /api/supply-orders/:id/receive to receive items." });
    }

    const doc = await SupplyOrder.findById(id);
    if (!doc) return res.status(404).json({ message: "Supply order not found" });

    // (keep other future transitions if you add them here)
    return res.json({ ok: true, data: doc });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/** PUT edit (IM) — quantity, needDate, note (blocked once locked) */
exports.update = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const doc0 = await SupplyOrder.findById(id);
    if (!doc0) return res.status(404).json({ message: "Supply order not found" });
    if (isLocked(doc0.status)) {
      return res.status(400).json({ message: "Received/cancelled orders cannot be edited" });
    }

    const update = {};
    if (req.body.quantity != null) update.quantity = Number(req.body.quantity);
    if (req.body.needDate) update.needDate = new Date(req.body.needDate);
    if (req.body.note != null) update.note = String(req.body.note);

    const doc = await SupplyOrder.findByIdAndUpdate(id, { $set: update }, { new: true })
      .populate("material", "materialId name category")
      .populate("supplier", "name company_name")
      .populate("orderedBy", "usermail");

    return res.json({ ok: true, data: doc });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/** DELETE: remove order (IM) — blocked if locked or partially received */
exports.remove = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const doc = await SupplyOrder.findById(id).lean();
    if (!doc) return res.status(404).json({ message: "Supply order not found" });

    if (isLocked(doc.status) || (doc.receivedQty || 0) > 0) {
      return res.status(400).json({ message: "Cannot delete an order that is received or partially received" });
    }

    await SupplyOrder.findByIdAndDelete(id);
    return res.json({ ok: true, deleted: 1, id });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
