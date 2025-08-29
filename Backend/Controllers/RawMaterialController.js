const RawMaterial = require("../Model/RawMaterial");

const createRawMaterial = async (req, res) => {
  try {
    const {
      name, category, description = "", uom, quantity, reorderLevel, brand = ""
    } = req.body;

    const managerId =
      req.user?._id ||
      req.user?.id ||
      req.user?.user?._id ||
      req.body.createdBy;

    const errors = [];
    if (!name || name.trim().length < 2) errors.push("Valid Material Name is required.");
    if (!category) errors.push("Category is required.");
    if (!uom) errors.push("Unit of Measurement is required.");
    if (quantity == null || isNaN(quantity) || Number(quantity) < 0) errors.push("Quantity must be ≥ 0.");
    if (reorderLevel == null || isNaN(reorderLevel) || Number(reorderLevel) < 0) errors.push("Reorder Level must be ≥ 0.");
    if (!managerId) errors.push("Missing inventory manager id.");

    if (errors.length) return res.status(400).json({ ok: false, message: "Validation failed", errors });

    const doc = await RawMaterial.create({
      name: name.trim(),
      category,
      description: description.trim(),
      uom,
      quantity: Number(quantity),
      reorderLevel: Number(reorderLevel),
      brand: brand.trim(),
      createdBy: managerId, // <-- from JWT
    });

    return res.status(201).json({ ok: true, data: doc });
  } catch (err) {
    if (err.name === "ValidationError") {
      const details = Object.values(err.errors).map(e => e.message);
      return res.status(400).json({ ok: false, message: "Validation failed", errors: details });
    }
    if (err.name === "CastError") {
      return res.status(400).json({ ok: false, message: `Invalid value for ${err.path}`, errors: [err.message] });
    }
    console.error("createRawMaterial error:", err);
    return res.status(500).json({ ok: false, message: "Failed to create raw material", error: err.message });
  }
};

const listRawMaterials = async (_req, res) => {
  try {
    const list = await RawMaterial.find().sort({ createdAt: -1 });
    return res.json({ ok: true, data: list });
  } catch (err) {
    return res.status(500).json({ ok: false, message: "List failed", error: err.message });
  }
};

module.exports = { createRawMaterial, listRawMaterials };
