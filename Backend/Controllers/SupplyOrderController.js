// Backend/Controllers/SupplyOrderController.js
const mongoose = require("mongoose");
const SupplyOrder = require("../Model/SupplyOrder");
const RawMaterial = require("../Model/RawMaterial");
const Supplier = require("../Model/Supplier");
const SupplierMaterial = require("../Model/SupplierMaterial");

/** Utility */
function isId(x) { return mongoose.isValidObjectId(x); }

/** GET: suppliers that can supply a given material */
exports.suppliersForMaterial = async (req, res) => {
  try {
    const materialId = req.params.materialId;
    if (!isId(materialId)) return res.status(400).json({ message: "Invalid materialId" });

    const links = await SupplierMaterial.find({ material: materialId, active: true })
      .populate("supplier", "name company_name person_id")
      .lean();

    const suppliers = links.map(l => ({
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

/** POST: create supply order */
exports.create = async (req, res) => {
  try {
    const { materialId, supplierId, quantity, needDate, note } = req.body || {};

    if (!materialId || !supplierId || !quantity)
      return res.status(400).json({ message: "materialId, supplierId, quantity are required" });

    if (!isId(materialId) || !isId(supplierId))
      return res.status(400).json({ message: "Invalid IDs" });

    // verify material & supplier
    const [material, supplier] = await Promise.all([
      RawMaterial.findById(materialId).lean(),
      Supplier.findById(supplierId).lean(),
    ]);
    if (!material) return res.status(404).json({ message: "Raw material not found" });
    if (!supplier) return res.status(404).json({ message: "Supplier not found" });

    // supplier must actually supply this material
    const link = await SupplierMaterial.findOne({ supplier: supplierId, material: materialId, active: true }).lean();
    if (!link) return res.status(400).json({ message: "Selected supplier does not supply this raw material" });

    const orderedBy = req.user?._id; // set by auth middleware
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

/** GET: list supply orders (simple pagination) */
exports.list = async (req, res) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || "20", 10)));
    const skip  = (page - 1) * limit;

    const [items, total] = await Promise.all([
      SupplyOrder.find({})
        .sort("-createdAt").skip(skip).limit(limit)
        .populate("material", "materialId name category")
        .populate("supplier", "name company_name")
        .populate("orderedBy", "usermail")
        .lean(),
      SupplyOrder.countDocuments({}),
    ]);

    return res.json({ meta: { page, limit, total, pages: Math.ceil(total / limit) }, data: items });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/** GET: one order */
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

/** PUT: quick status update */
exports.updateStatus = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const { status } = req.body || {};
    const allowed = ["pending", "ordered", "received", "cancelled"];
    if (!allowed.includes(status)) return res.status(400).json({ message: "Invalid status" });

    const doc = await SupplyOrder.findByIdAndUpdate(id, { $set: { status } }, { new: true });
    if (!doc) return res.status(404).json({ message: "Supply order not found" });

    return res.json({ ok: true, data: doc });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/** PUT: edit quantity/needDate/note/(supplier)/status */
exports.update = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const allowedStatus = ["pending", "ordered", "received", "cancelled"];

    const update = {};
    if (req.body.quantity != null) update.quantity = Number(req.body.quantity);
    if (req.body.needDate) update.needDate = new Date(req.body.needDate);
    if (req.body.note != null) update.note = String(req.body.note);
    if (req.body.status) {
      if (!allowedStatus.includes(req.body.status)) return res.status(400).json({ message: "Invalid status" });
      update.status = req.body.status;
    }

    // Optional supplier change — validate relationship
    if (req.body.supplierId) {
      const order = await SupplyOrder.findById(id).lean();
      if (!order) return res.status(404).json({ message: "Supply order not found" });

      const supplierId = req.body.supplierId;
      if (!isId(supplierId)) return res.status(400).json({ message: "Invalid supplierId" });

      const supplier = await Supplier.findById(supplierId).lean();
      if (!supplier) return res.status(404).json({ message: "Supplier not found" });

      const link = await SupplierMaterial.findOne({ supplier: supplierId, material: order.material, active: true }).lean();
      if (!link) return res.status(400).json({ message: "This supplier does not supply that material" });

      update.supplier = supplierId;
    }

    const doc = await SupplyOrder.findByIdAndUpdate(id, { $set: update }, { new: true })
      .populate("material", "materialId name category")
      .populate("supplier", "name company_name")
      .populate("orderedBy", "usermail");

    if (!doc) return res.status(404).json({ message: "Supply order not found" });
    return res.json({ ok: true, data: doc });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/** DELETE: remove order */
exports.remove = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const doc = await SupplyOrder.findByIdAndDelete(id);
    if (!doc) return res.status(404).json({ message: "Supply order not found" });

    return res.json({ ok: true, deleted: 1, id });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
