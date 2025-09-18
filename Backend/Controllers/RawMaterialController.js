const RawMaterial = require("../Model/RawMaterial");
const mongoose = require("mongoose");
const { checkMaterial } = require("./stockMonitor");

const ALLOWED_UPDATES = [
  "name", "category", "description", "uom", "quantity", "reorderLevel", "brand",
  "alertEnabled", "criticalBelowPct", "hysteresisPct", "safeStockDays", "reorderQty"
];

// 🔔 helper: broadcast a socket event to all clients
function emitRMUpdate(app, payload) {
  try {
    const io = app && typeof app.get === "function" ? app.get("io") : null;
    if (io) io.emit("inventory:rawMaterialUpdated", payload);
  } catch (_) {
    /* no-op */
  }
}

const createRawMaterial = async (req, res) => {
  try {
    const { name, category, description = "", uom, quantity, reorderLevel, brand = "" } = req.body;
    const managerId = req.user?._id || req.user?.id || req.user?.user?._id || req.body.createdBy;

    const errors = [];
    if (!name || name.trim().length < 2) errors.push("Valid Material Name is required.");
    if (!category) errors.push("Category is required.");
    if (!uom) errors.push("Unit of Measurement is required.");
    if (quantity == null || isNaN(quantity) || Number(quantity) < 0) errors.push("Quantity must be ≥ 0.");
    if (reorderLevel == null || isNaN(reorderLevel) || Number(reorderLevel) < 0) errors.push("Reorder Level must be ≥ 0.");
    if (!managerId) errors.push("Missing inventory manager id.");
    if (errors.length) return res.status(400).json({ ok: false, message: "Validation failed", errors });

    const doc = await RawMaterial.create({
      name: name.trim(), category, description: description.trim(), uom,
      quantity: Number(quantity), reorderLevel: Number(reorderLevel),
      brand: brand.trim(), createdBy: managerId,
    });

    await checkMaterial(req.app.get("io"), doc._id);

    // 🔔 notify clients
    emitRMUpdate(req.app, { type: "created", id: String(doc._id) });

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

const getRawMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ ok: false, message: "Invalid id" });

    const doc = await RawMaterial.findById(id);
    if (!doc) return res.status(404).json({ ok: false, message: "Not found" });

    return res.json({ ok: true, data: doc });
  } catch (err) {
    return res.status(500).json({ ok: false, message: "Fetch failed", error: err.message });
  }
};

const updateRawMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ ok: false, message: "Invalid id" });

    const incoming = {};
    for (const k of ALLOWED_UPDATES) if (req.body[k] !== undefined) incoming[k] = req.body[k];

    const errs = [];
    if (incoming.name != null && String(incoming.name).trim().length < 2) errs.push("Valid Material Name is required.");
    if (incoming.category != null && !["Paper","Board","Ink","Finishing Materials","Other"].includes(incoming.category)) errs.push("Invalid category.");
    if (incoming.uom != null && !["Sheets","Reams","Liters","Milliliters","Can","Packs","Rolls"].includes(incoming.uom)) errs.push("Invalid unit of measurement.");
    if (incoming.quantity != null && (isNaN(incoming.quantity) || Number(incoming.quantity) < 0)) errs.push("Quantity must be ≥ 0.");
    if (incoming.reorderLevel != null && (isNaN(incoming.reorderLevel) || Number(incoming.reorderLevel) < 0)) errs.push("Reorder Level must be ≥ 0.");
    if (errs.length) return res.status(400).json({ ok: false, message: "Validation failed", errors: errs });

    if (incoming.name != null) incoming.name = String(incoming.name).trim();
    if (incoming.description != null) incoming.description = String(incoming.description).trim();
    if (incoming.brand != null) incoming.brand = String(incoming.brand).trim();
    if (incoming.quantity != null) incoming.quantity = Number(incoming.quantity);
    if (incoming.reorderLevel != null) incoming.reorderLevel = Number(incoming.reorderLevel);

    delete incoming.materialId;
    delete incoming.createdBy;

    const updated = await RawMaterial.findByIdAndUpdate(
      id,
      { $set: incoming },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ ok: false, message: "Not found" });

    if (updated.quantity < 0) {
      return res.status(409).json({
        ok: false,
        message: "Quantity cannot be negative after update.",
        errors: ["Quantity cannot be negative after update."]
      });
    }

    await checkMaterial(req.app.get("io"), updated._id);

    // 🔔 notify clients
    emitRMUpdate(req.app, { type: "updated", id: String(updated._id) });

    return res.json({ ok: true, data: updated });
  } catch (err) {
    if (err.name === "ValidationError") {
      const details = Object.values(err.errors).map(e => e.message);
      return res.status(400).json({ ok: false, message: "Validation failed", errors: details });
    }
    if (err.name === "CastError") {
      return res.status(400).json({ ok: false, message: `Invalid value for ${err.path}`, errors: [err.message] });
    }
    console.error("updateRawMaterial error:", err);
    return res.status(500).json({ ok: false, message: "Update failed", error: err.message });
  }
};

const deleteRawMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ ok: false, message: "Invalid id" });

    const result = await RawMaterial.findByIdAndDelete(id);
    if (!result) return res.status(404).json({ ok: false, message: "Not found" });

    // 🔔 notify clients
    emitRMUpdate(req.app, { type: "deleted", id: String(id) });

    return res.json({ ok: true, deleted: 1, id });
  } catch (err) {
    console.error("deleteRawMaterial error:", err);
    return res.status(500).json({ ok: false, message: "Delete failed", error: err.message });
  }
};
const listPaperBoardNames = async (_req, res) => {
  try {
    const mats = await RawMaterial
      .find({ category: { $in: ["Paper", "Board"] } })
      .select("_id name brand uom category")
      .sort({ name: 1, brand: 1 });

    const data = mats.map(m => ({
      id: String(m._id),
      name: m.name,                 // canonical text for saving into ProductPaper.paperType
      brand: m.brand || "",
      uom: m.uom || "",
      category: m.category,
      // nice label for UI pickers (e.g. "Art Card 350gsm — NineHeart (Sheets)")
      label: [m.name, m.brand ? `— ${m.brand}` : "", m.uom ? `(${m.uom})` : ""].filter(Boolean).join(" ")
    }));

    return res.json({ ok: true, data });
  } catch (err) {
    console.error("listPaperBoardNames error:", err);
    return res.status(500).json({ ok: false, message: "Failed to load paper/board options", error: err.message });
  }
};

module.exports = {
  createRawMaterial,
  listRawMaterials,
  getRawMaterial,
  updateRawMaterial,
  deleteRawMaterial,
  listPaperBoardNames,
};
