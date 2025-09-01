// Backend/Controllers/SupplierMaterialController.js
const mongoose = require("mongoose");
const Supplier = require("../Model/Supplier");
const SupplierMaterial = require("../Model/SupplierMaterial");

function isId(x) { return mongoose.isValidObjectId(x); }

/**
 * GET /api/supplier-materials/by-supplier/:id
 * (inventory_manager) – list materials linked to the supplier
 */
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

/**
 * GET /api/supplier-materials/my
 * (supplier) – list materials linked to the **logged-in** supplier
 */
exports.listMine = async (req, res) => {
  try {
    const personId = req.user?._id; // set by auth middleware
    if (!personId) return res.status(401).json({ message: "Unauthorized" });

    // Find the Supplier doc belonging to this person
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
