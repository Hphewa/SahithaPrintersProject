const mongoose = require("mongoose");

const productImageSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true, index: true },
  url: { type: String, required: true, trim: true },
  alt: { type: String, default: "" }
}, { timestamps: true });

productImageSchema.index({ product: 1, url: 1 }, { unique: true });

module.exports = mongoose.model("ProductImage", productImageSchema);
