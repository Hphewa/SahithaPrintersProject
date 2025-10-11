// Backend/Controllers/SupplierMaterialController.js
const mongoose = require("mongoose");
const Supplier = require("../Model/Supplier");
const SupplierMaterial = require("../Model/SupplierMaterial");

const isId = (x) => mongoose.isValidObjectId(x);

/* ========== inventory_manager: list any supplier's links ========== */
exports.listBySupplier = async (req, res) => {
  try {
    const supplierId = req.params.id;
    if (!isId(supplierId)) return res.status(400).json({ message: "Invalid supplier id" });

    const items = await SupplierMaterial.find({ supplier: supplierId })
      .populate("material", "materialId name category uom")
      .lean();

    return res.json({ data: items });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/* ========== supplier: list my links ========== */
exports.listMine = async (req, res) => {
  try {
    const personId = req.user?._id;
    if (!personId) return res.status(401).json({ message: "Unauthorized" });

    const me = await Supplier.findOne({ person_id: personId }).lean();
    if (!me) return res.status(404).json({ message: "Supplier record not found" });

    const items = await SupplierMaterial.find({ supplier: me._id })
      .populate("material", "materialId name category uom")
      .lean();

    return res.json({ data: items });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/* ========== supplier: create a new link for myself ========== */
exports.createMine = async (req, res) => {
  try {
    const personId = req.user?._id;
    if (!personId) return res.status(401).json({ message: "Unauthorized" });

    const me = await Supplier.findOne({ person_id: personId });
    if (!me) return res.status(404).json({ message: "Supplier record not found" });

    // accept either materialId or material from the client
    const rawMatId = req.body.materialId || req.body.material;
    if (!isId(rawMatId)) return res.status(400).json({ message: "Invalid material id" });

    const { price, leadTimeDays, minOrderQty, active = true } = req.body;

    const dup = await SupplierMaterial.findOne({ supplier: me._id, material: rawMatId });
    if (dup) return res.status(409).json({ message: "This material is already linked." });

    const doc = await SupplierMaterial.create({
      supplier: me._id,
      material: rawMatId,
      price: price != null ? Number(price) : undefined,
      leadTimeDays: leadTimeDays != null ? parseInt(leadTimeDays, 10) : undefined,
      minOrderQty: minOrderQty != null ? parseInt(minOrderQty, 10) : undefined,
      active: !!active,
    });

    const populated = await doc.populate("material", "materialId name category uom");
    return res.status(201).json({ data: populated });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};


/* ========== supplier: update one of my links ========== */
exports.updateMine = async (req, res) => {
  try {
    const personId = req.user?._id;
    if (!personId) return res.status(401).json({ message: "Unauthorized" });

    const me = await Supplier.findOne({ person_id: personId }).lean();
    if (!me) return res.status(404).json({ message: "Supplier record not found" });

    const { id } = req.params;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const patch = {};
    if (req.body.price !== undefined) patch.price = Number(req.body.price);
    if (req.body.leadTimeDays !== undefined) patch.leadTimeDays = parseInt(req.body.leadTimeDays, 10);
    if (req.body.minOrderQty !== undefined) patch.minOrderQty = parseInt(req.body.minOrderQty, 10);
    if (req.body.active !== undefined) patch.active = !!req.body.active;

    const updated = await SupplierMaterial.findOneAndUpdate(
      { _id: id, supplier: me._id },
      { $set: patch },
      { new: true }
    ).populate("material", "materialId name category uom");

    if (!updated) return res.status(404).json({ message: "Not found" });
    return res.json({ data: updated });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

/* ========== supplier: delete one of my links ========== */
exports.deleteMine = async (req, res) => {
  try {
    const personId = req.user?._id;
    if (!personId) return res.status(401).json({ message: "Unauthorized" });

    const me = await Supplier.findOne({ person_id: personId }).lean();
    if (!me) return res.status(404).json({ message: "Supplier record not found" });

    const { id } = req.params;
    if (!isId(id)) return res.status(400).json({ message: "Invalid id" });

    const result = await SupplierMaterial.findOneAndDelete({ _id: id, supplier: me._id });
    if (!result) return res.status(404).json({ message: "Not found" });

    return res.json({ ok: true, id });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
