const mongoose = require("mongoose");

const productPaperSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true, index: true },
  paperType:  { type: String, required: true, trim: true },
  paperPrice: { type: Number, required: true, min: 0 }
}, { timestamps: true });

productPaperSchema.index({ product: 1, paperType: 1 }, { unique: true });

module.exports = mongoose.model("ProductPaper", productPaperSchema);
