const mongoose = require("mongoose");
const CATEGORY = ["Paper", "Board", "Ink", "Finishing Materials", "Other"];
const UOM = ["Sheets", "Reams", "Liters", "Milliliters", "Can", "Packs", "Rolls"];

const rawMaterialSchema = new mongoose.Schema(
  {
    materialId: { type: String, unique: true, index: true },

    name: {
      type: String,
      required: [true, "Material Name is required"],
      trim: true,
      minlength: [2, "Material Name must be at least 2 characters"],
      maxlength: [80, "Material Name must be at most 80 characters"],
    },

    category: { type: String, enum: CATEGORY, required: [true, "Category is required"] },
    description: { type: String, trim: true, maxlength: [300, "Description must be ≤ 300 chars"], default: "" },
    uom: { type: String, enum: UOM, required: [true, "Unit of Measurement is required"] },

    // Current on-hand quantity
    quantity: { type: Number, required: [true, "Quantity is required"], min: [0, "Quantity cannot be negative"], default: 0 },

    // Minimum level that triggers "low" status (we'll use this as min stock)
    reorderLevel: { type: Number, required: [true, "Reorder Level is required"], min: [0, "Reorder level cannot be negative"], default: 0 },

    brand: { type: String, trim: true, maxlength: [60, "Brand must be ≤ 60 chars"], default: "" },

    // --- LOW STOCK ALERT CONFIG (NEW) ---
    alertEnabled:     { type: Boolean, default: true },           // turn alerts on/off per material
    criticalBelowPct: { type: Number, min: 0, max: 1, default: 0.5 },  // "critical" when qty <= min * 0.5
    hysteresisPct:    { type: Number, min: 0, max: 1, default: 0.05 }, // auto-resolve when qty >= min*(1+hysteresis)
    safeStockDays:    { type: Number, min: 1, max: 180, default: 7 },  // prediction window (days left threshold)
    reorderQty:       { type: Number, min: 0, default: 0 },            // suggested order qty (used by quick action)

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Person",
      required: true,
    },
  },
  {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON:   { virtuals: true },
  }
);

// Helpful virtuals for UI & alerts
rawMaterialSchema.virtual("belowReorder").get(function () {
  if (this.reorderLevel == null) return false;
  return this.quantity < this.reorderLevel;
});

rawMaterialSchema.virtual("severity").get(function () {
  const min = this.reorderLevel ?? 0;
  const critEdge = Math.max(1, Math.floor(min * (this.criticalBelowPct ?? 0.5)));
  if (this.quantity <= critEdge && min > 0) return "critical";
  if (this.quantity < min) return "low";
  return "ok";
});

// Speed up queries that scan for low stock
rawMaterialSchema.index({ quantity: 1, reorderLevel: 1 });

// ---- Auto-increment (RM0001, RM0002, ...) using Counter(name, seq) ----
const Counter = require("./Counter");

rawMaterialSchema.pre("save", async function (next) {
  if (this.materialId) return next();

  try {
    const seqDoc = await Counter.findOneAndUpdate(
      { name: "raw_material_seq" },
      { $inc: { seq: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    const num = String(seqDoc.seq).padStart(4, "0");
    this.materialId = `RM${num}`;
    next();
  } catch (err) {
    next(err);
  }
});

module.exports = mongoose.model("RawMaterial", rawMaterialSchema);
module.exports.CATEGORY = CATEGORY;
module.exports.UOM = UOM;
