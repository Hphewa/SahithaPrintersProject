const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    productName: { type: String, required: true, trim: true, unique: true },
    artworkCost: { type: Number, required: true, min: 0 },
    machineCost: { type: Number, required: true, min: 0 },
    plateCost: { type: Number, required: true, min: 0 },
    additionalCost: { type: Number, default: 0, min: 0 },
    startByQuantity: { type: Number, required: true, min: 1 },
    description: { type: String, default: "" },
  },
  { timestamps: true }
);

productSchema.index({ productName: 1 });

module.exports = mongoose.model("Product", productSchema);
