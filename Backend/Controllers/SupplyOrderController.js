// Backend/Controllers/SupplyOrderController.js
const mongoose = require("mongoose");
const SupplyOrder = require("../Model/SupplyOrder");
const RawMaterial = require("../Model/RawMaterial");
const Supplier = require("../Model/Supplier");
const SupplierMaterial = require("../Model/SupplierMaterial");

/** Utility */
function isId(x) { return mongoose.isValidObjectId(x); }
function isLocked(status) { return status === "received" || status === "cancelled"; }

const ALL_STATUSES = ["pending", "confirmed", "delivered", "received", "cancelled"];
const SUP_EDITABLE = ["confirmed", "delivered", "cancelled"];

/* ---------- helper: resolve the logged-in supplier's _id ---------- */
async function getSupplierIdFromReq(req) {
  const personId = req.user?._id; // set by auth middleware
  if (!personId) return null;
  const sup = await Supplier.findOne({ person_id: personId }).select("_id").lean();
  return sup?._id || null;
}

/* ---------- computed pricing helpers ---------- */
function pricingSnapshot(doc) {
  const qty = Number(doc.quantity || 0);
  const unit = doc.unitPrice ?? null;
  const total = unit != null ? qty * unit : null;
  const isFull = doc.paymentMode === "full";
  const advPct = isFull ? 100 : (doc.advancePercent || 50);
  const advanceDue = total != null ? Math.round((total * advPct) / 100) : null;
  const finalDue = total != null ? (total - (doc.advancePayment?.amount || 0)) : null;
  return { qty, unit, total, advanceDue, finalDue, currency: doc.currency || "LKR" };
}

function decorate(doc) {
  const o = doc.toObject ? doc.toObject() : doc;
  o._pricing = pricingSnapshot(o);
  return o;
}

/* ======================================================================
 * SUPPLIER-FACING ENDPOINTS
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
        .populate("material", "materialId name category uom")
        .populate("supplier", "name company_name")
        .populate("orderedBy", "usermail")
        .lean(),
      SupplyOrder.countDocuments(filter),
    ]);

    return res.json({
      meta: { page, limit, total, pages: Math.ceil(total / limit) },
      data: items.map(decorate),
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/**
 * PUT /api/supply-orders/:id/supplier-status
 * Supplier confirms/cancels/delivers OR changes ETA while confirmed.
 * When confirming, supplier may also set unitPrice + paymentMode + advancePercent.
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

    // Optional pricing/terms from supplier
    const unitPrice = req.body?.unitPrice != null ? Number(req.body.unitPrice) : null;
    const paymentMode = req.body?.paymentMode || null; // 'advance' | 'full'
    const advancePercent = req.body?.advancePercent != null ? Number(req.body.advancePercent) : null;

    if (!status && etaDate) {
      if (doc.status !== "confirmed")
        return res.status(400).json({ message: "ETA can only be updated while order is confirmed" });

      doc.supplierEtaDate = etaDate;
      doc.supplierEtaUpdatedAt = new Date();
      await doc.save();
    } else {
      if (!["confirmed", "delivered", "cancelled"].includes(status)) {
        return res.status(403).json({ message: "Suppliers may set only confirmed/delivered/cancelled" });
      }

      if (doc.status === "pending" && status === "confirmed") {
        if (!etaDate) return res.status(400).json({ message: "Confirming an order requires a delivery date (etaDate)" });

        // allow supplier to set/adjust price + payment terms at confirm
        if (unitPrice != null && !(unitPrice >= 0)) {
          return res.status(400).json({ message: "unitPrice must be a non-negative number" });
        }
        if (paymentMode && !["advance", "full"].includes(paymentMode)) {
          return res.status(400).json({ message: "paymentMode must be 'advance' or 'full'" });
        }
        if (advancePercent != null && !(advancePercent >= 1 && advancePercent <= 100)) {
          return res.status(400).json({ message: "advancePercent must be 1..100" });
        }

        if (unitPrice != null) doc.unitPrice = unitPrice;
        if (!doc.unitPrice && doc.initialUnitPrice != null) doc.unitPrice = doc.initialUnitPrice; // fallback
        if (!doc.unitPrice) return res.status(400).json({ message: "Missing unitPrice; supplier must set one." });

        if (paymentMode) doc.paymentMode = paymentMode;
        if (advancePercent != null) doc.advancePercent = advancePercent;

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
      .populate("material", "materialId name category uom")
      .populate("supplier", "name company_name")
      .populate("orderedBy", "usermail");

    return res.json({ ok: true, data: decorate(populated) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/* ======================================================================
 * INVENTORY MANAGER ENDPOINTS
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
      price: l.price ?? null,             // initial reference price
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

    const [material, supplier, link] = await Promise.all([
      RawMaterial.findById(materialId).lean(),
      Supplier.findById(supplierId).lean(),
      SupplierMaterial.findOne({ supplier: supplierId, material: materialId, active: true }).lean(),
    ]);
    if (!material) return res.status(404).json({ message: "Raw material not found" });
    if (!supplier) return res.status(404).json({ message: "Supplier not found" });
    if (!link) return res.status(400).json({ message: "Selected supplier does not supply this raw material" });

    const orderedBy = req.user?._id; // IM's person _id (from auth)
    if (!orderedBy) return res.status(401).json({ message: "Unauthorized" });

    const payload = {
      material: materialId,
      supplier: supplierId,
      quantity: Number(quantity),
      note: note || "",
      orderedBy,
      // show initial unit price to supplier; final will be set on confirm
      initialUnitPrice: link.price ?? null,
    };
    if (needDate) payload.needDate = new Date(needDate);

    const doc = await SupplyOrder.create(payload);
    return res.status(201).json({ ok: true, data: decorate(doc) });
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
        .populate("material", "materialId name category uom")
        .populate("supplier", "name company_name")
        .populate("orderedBy", "usermail")
        .lean(),
      SupplyOrder.countDocuments({}),
    ]);

    return res.json({
      meta: { page, limit, total, pages: Math.ceil(total / limit) },
      data: items.map(decorate),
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
      .populate("material", "materialId name category uom")
      .populate("supplier", "name company_name")
      .populate("orderedBy", "usermail");
    if (!doc) return res.status(404).json({ message: "Supply order not found" });

    return res.json({ data: decorate(doc) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/* ===================== RECEIVING (stock) ===================== */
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

    if (order.status === "cancelled") return res.status(400).json({ message: "Cannot receive a cancelled order" });
    if (order.status !== "delivered") return res.status(400).json({ message: "Can only receive after supplier delivered" });

    const remaining = Math.max(0, Number(order.quantity) - Number(order.receivedQty || 0));
    if (remaining <= 0) return res.status(400).json({ message: "Order already fully received" });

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
      .populate("material", "materialId name category uom")
      .populate("supplier", "name company_name")
      .populate("orderedBy", "usermail");

    return res.json({ ok: true, data: decorate(populated) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/* ===================== QUICK STATUS (kept minimal) ===================== */
exports.updateStatus = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const doc = await SupplyOrder.findById(id);
    if (!doc) return res.status(404).json({ message: "Supply order not found" });

    return res.json({ ok: true, data: decorate(doc) });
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
    if (isLocked(doc0.status)) return res.status(400).json({ message: "Received/cancelled orders cannot be edited" });

    const update = {};
    if (req.body.quantity != null) update.quantity = Number(req.body.quantity);
    if (req.body.needDate) update.needDate = new Date(req.body.needDate);
    if (req.body.note != null) update.note = String(req.body.note);

    const doc = await SupplyOrder.findByIdAndUpdate(id, { $set: update }, { new: true })
      .populate("material", "materialId name category uom")
      .populate("supplier", "name company_name")
      .populate("orderedBy", "usermail");

    return res.json({ ok: true, data: decorate(doc) });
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

/* ======================================================================
 * PAYMENTS
 * ====================================================================== */

/** POST /api/supply-orders/:id/payments/advance  (IM) multipart: amount + file field 'supplyAdvanceReceipt' */
exports.uploadAdvancePayment = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const order = await SupplyOrder.findById(id);
    if (!order) return res.status(404).json({ message: "Supply order not found" });
    if (order.status !== "confirmed") return res.status(400).json({ message: "Advance allowed when order is confirmed" });

    // Compute pricing snapshot (qty * unitPrice, advanceDue, etc.)
    const snap = pricingSnapshot(order); // { qty, unit, total, advanceDue, finalDue }
    if (snap.total == null || !(snap.total > 0)) {
      return res.status(400).json({ message: "Cannot determine total; ensure unitPrice is set at confirm." });
    }

    // If IM didn't provide amount or provided 0/NaN -> default to advanceDue
    let amount = req.body?.amount != null ? Number(req.body.amount) : NaN;
    if (!(amount > 0)) amount = snap.advanceDue ?? 0;

    // Validate bounds
    if (!(amount > 0)) return res.status(400).json({ message: "Advance amount must be greater than 0" });
    if (amount > snap.total) return res.status(400).json({ message: "Advance amount cannot exceed total" });

    // File meta (optional)
    const f = req.file;
    const receipt = f
      ? {
          url: `/uploads/receipts/${f.filename}`,
          filename: f.filename,
          mimetype: f.mimetype,
          size: f.size,
          originalname: f.originalname,
        }
      : undefined;

    order.advancePayment = {
      amount,
      receipt,
      uploadedBy: req.user?._id,
      uploadedAt: new Date(),
      verified: false,
      verifiedAt: null,
    };

    await order.save();

    const populated = await SupplyOrder.findById(order._id)
      .populate("material", "materialId name category uom")
      .populate("supplier", "name company_name")
      .populate("orderedBy", "usermail");

    return res.json({ ok: true, data: decorate(populated) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/** POST /api/supply-orders/:id/payments/final  (IM) multipart: amount + file field 'supplyFinalReceipt' */
exports.uploadFinalPayment = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const order = await SupplyOrder.findById(id);
    if (!order) return res.status(404).json({ message: "Supply order not found" });
    if (order.status !== "received") return res.status(400).json({ message: "Final payment allowed after items are received" });

    const snap = pricingSnapshot(order); // { total, ... }
    if (snap.total == null || !(snap.total > 0)) {
      return res.status(400).json({ message: "Cannot determine total; ensure unitPrice is set." });
    }

    const alreadyPaid = Number(order.advancePayment?.amount || 0);
    let due = Math.max(0, snap.total - alreadyPaid);

    // If IM didn't provide amount or provided 0/NaN -> default to remaining due
    let amount = req.body?.amount != null ? Number(req.body.amount) : NaN;
    if (!(amount > 0)) amount = due;

    // Validate bounds
    if (!(amount > 0)) return res.status(400).json({ message: "Final amount must be greater than 0" });
    if (amount > due) return res.status(400).json({ message: "Final amount cannot exceed remaining due" });

    const f = req.file;
    const receipt = f
      ? {
          url: `/uploads/receipts/${f.filename}`,
          filename: f.filename,
          mimetype: f.mimetype,
          size: f.size,
          originalname: f.originalname,
        }
      : undefined;

    order.finalPayment = {
      amount,
      receipt,
      uploadedBy: req.user?._id,
      uploadedAt: new Date(),
      verified: false,
      verifiedAt: null,
    };

    await order.save();

    const populated = await SupplyOrder.findById(order._id)
      .populate("material", "materialId name category uom")
      .populate("supplier", "name company_name")
      .populate("orderedBy", "usermail");

    return res.json({ ok: true, data: decorate(populated) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};


    

/** PUT /api/supply-orders/:id/payments/:kind/verify  (supplier) body { verified: boolean } */
exports.verifyPayment = async (req, res) => {
  try {
    const id = req.params.id;
    const kind = (req.params.kind || "").toLowerCase(); // 'advance'|'final'
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });
    if (!["advance", "final"].includes(kind)) return res.status(400).json({ message: "Invalid payment kind" });

    const supplierId = await getSupplierIdFromReq(req);
    if (!supplierId) return res.status(401).json({ message: "Unauthorized" });

    const order = await SupplyOrder.findOne({ _id: id, supplier: supplierId });
    if (!order) return res.status(404).json({ message: "Order not found for this supplier" });

    const verified = !!req.body?.verified;

    if (kind === "advance") {
      if (!order.advancePayment) return res.status(400).json({ message: "No advance payment uploaded" });
      order.advancePayment.verified = verified;
      order.advancePayment.verifiedAt = new Date();
    } else {
      if (!order.finalPayment) return res.status(400).json({ message: "No final payment uploaded" });
      order.finalPayment.verified = verified;
      order.finalPayment.verifiedAt = new Date();
    }

    await order.save();

    const populated = await SupplyOrder.findById(order._id)
      .populate("material", "materialId name category uom")
      .populate("supplier", "name company_name")
      .populate("orderedBy", "usermail");

    return res.json({ ok: true, data: decorate(populated) });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
