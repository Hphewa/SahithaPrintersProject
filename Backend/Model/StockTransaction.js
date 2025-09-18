// Backend/Model/StockTransaction.js
const { Schema, model, Types } = require("mongoose");

const TxItemSchema = new Schema({
  material: { type: Types.ObjectId, ref: "RawMaterial", required: true },
  qty: { type: Number, required: true }, // negative for consumption, positive for receipts
}, { _id: false });

const StockTransactionSchema = new Schema({
  type: { type: String, enum: ["receipt", "consumption", "adjustment"], required: true, index: true },
  items: { type: [TxItemSchema], default: [] },

  orderId: { type: Types.ObjectId, ref: "Order" },
  taskId:  { type: Types.ObjectId, ref: "Task" },

  actor: { type: Types.ObjectId, ref: "Person" },      // who caused it (e.g., worker)
  verifiedBy: { type: Types.ObjectId, ref: "Person" }, // manager who approved
  note: String,
}, { timestamps: true });

module.exports = model("StockTransaction", StockTransactionSchema);
