// Backend/Model/SupplyOrder.js
const { Schema, model, Types } = require("mongoose");

const SupplyOrderSchema = new Schema(
  {
    material:   { type: Types.ObjectId, ref: "RawMaterial", required: true },
    supplier:   { type: Types.ObjectId, ref: "Supplier", required: true },
    quantity:   { type: Number, required: true, min: 1 },
    needDate:   { type: Date },                      // optional
    note:       { type: String, trim: true, maxlength: 400 },
    status:     { type: String, enum: ["pending", "ordered", "received", "cancelled"], default: "pending" },

    orderedBy:  { type: Types.ObjectId, ref: "Person", required: true }, // inventory manager placing the order
  },
  { timestamps: true }
);

SupplyOrderSchema.index({ material: 1, createdAt: -1 });

module.exports = model("SupplyOrder", SupplyOrderSchema);
