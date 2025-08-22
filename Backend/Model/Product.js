const { Schema, model } = require("mongoose");

const ProductSchema = new Schema(
  {
    productName: { type: String, required: true, trim: true, unique: true },
    artworkCost: { type: Number, required: true, min: 0 },
    machineCost: { type: Number, required: true, min: 0 },
    plateCost:   { type: Number, required: true, min: 0 },
    additionalCost: { type: Number, default: 0, min: 0 },
    qty: { type: Number, required: true, min: 1 },
    description: { type: String, default: "" },
  },
  { timestamps: true }
);

// ✅ Removed ProductSchema.index(...) to avoid duplicate index
module.exports = model("Product", ProductSchema);
