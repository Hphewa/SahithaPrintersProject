const mongoose = require("mongoose");

const productSizeSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true, index: true },
  size: { type: String, required: true, trim: true }
}, { timestamps: true });

productSizeSchema.index({ product: 1, size: 1 }, { unique: true });

module.exports = mongoose.model("ProductSize", productSizeSchema);
