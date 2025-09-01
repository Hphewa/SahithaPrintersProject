// Backend/Model/SupplyOrder.js
const { Schema, model, Types } = require("mongoose");

const SupplyOrderSchema = new Schema(
  {
    material:   { type: Types.ObjectId, ref: "RawMaterial", required: true },
    supplier:   { type: Types.ObjectId, ref: "Supplier", required: true },
    quantity:   { type: Number, required: true, min: 1 },

    // IM requested date (optional)
    needDate:   { type: Date },

    note:       { type: String, trim: true, maxlength: 400 },

    status: {
      type: String,
      enum: ["pending", "confirmed", "delivered", "received", "cancelled"],
      default: "pending",
    },

    // WHO placed the order (IM)
    orderedBy:  { type: Types.ObjectId, ref: "Person", required: true },

    // --- Supplier ETA + timeline stamps ---
    supplierEtaDate:      { type: Date }, // supplier promised delivery date
    supplierEtaUpdatedAt: { type: Date }, // when ETA was last changed

    confirmedAt: { type: Date },
    deliveredAt: { type: Date },
    receivedAt:  { type: Date },

    // --- NEW: how much has been received so far (same base UOM as material) ---
    receivedQty: { type: Number, default: 0, min: 0 },

    // --- NEW: lightweight receipt history for traceability (optional) ---
    receipts: [
      {
        receiptId: String,
        receivedAt: Date,
        receivedBy: { type: Types.ObjectId, ref: "Person" },
        note: String,
        items: [
          {
            material: { type: Types.ObjectId, ref: "RawMaterial" },
            qtyBase: Number,   // what was actually added to stock (base UOM)
            uom: String,       // UI info only
            stockTxn: { type: Types.ObjectId, ref: "StockTxn" }, // for future ledger
          },
        ],
      },
    ],
  },
  { timestamps: true }
);

SupplyOrderSchema.index({ material: 1, createdAt: -1 });

module.exports = model("SupplyOrder", SupplyOrderSchema);
