const mongoose = require("mongoose");
const CATEGORY = ["Paper", "Board", "Ink", "Finishing Materials", "Other"];
const UOM = ["Sheets", "Reams", "Liters", "Milliliters", "Kilograms", "Packs", "Rolls"];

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
    quantity: { type: Number, required: [true, "Quantity is required"], min: [0, "Quantity cannot be negative"], default: 0 },
    reorderLevel: { type: Number, required: [true, "Reorder Level is required"], min: [0, "Reorder level cannot be negative"], default: 0 },
    brand: { type: String, trim: true, maxlength: [60, "Brand must be ≤ 60 chars"], default: "" },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Person", // ✅ CHANGED from "User" to "Person"
      required: true,
    },
  },
  { timestamps: true }
);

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
