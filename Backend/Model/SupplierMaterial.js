const { Schema, model, Types } = require("mongoose");

const SupplierMaterialSchema = new Schema({
  supplier:     { type: Types.ObjectId, ref: "Supplier", required: true },
  material:     { type: Types.ObjectId, ref: "RawMaterial", required: true },
  price:        { type: Number, min: 0 },
  leadTimeDays: { type: Number, min: 0 },
  minOrderQty:  { type: Number, min: 0 },
  active:       { type: Boolean, default: true },
}, { timestamps: true });

SupplierMaterialSchema.index({ supplier: 1, material: 1 }, { unique: true });

module.exports = model("SupplierMaterial", SupplierMaterialSchema);
