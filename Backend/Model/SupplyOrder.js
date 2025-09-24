// Backend/Model/SupplyOrder.js
const { Schema, model, Types } = require("mongoose");

/* Small, reusable file meta */
const FileMetaSchema = new Schema(
  {
    url:          { type: String, trim: true },
    filename:     { type: String, trim: true },
    mimetype:     { type: String, trim: true },
    size:         { type: Number, min: 0 },
    originalname: { type: String, trim: true },
  },
  { _id: false }
);

/* (unused in current flows but kept if you reference later) */
const PaymentPhaseSchema = new Schema(
  {
    status: { type: String, enum: ["not_required", "due", "uploaded", "verified", "rejected"], default: "not_required" },
    amountExpected: { type: Number, min: 0, default: 0 },
    amountPaid:     { type: Number, min: 0, default: 0 },
    receiptPath:    { type: String, trim: true },
    uploadedAt:     { type: Date },
    uploadedBy:     { type: Types.ObjectId, ref: "Person" },
    verifiedAt:     { type: Date },
    verifiedBy:     { type: Types.ObjectId, ref: "Supplier" },
    verifyNote:     { type: String, trim: true, maxlength: 400 },
  },
  { _id: false }
);

const OfferSchema = new Schema(
  {
    actor:   { type: String, enum: ["supplier", "im"], required: true },
    unitPrice: { type: Number, min: 0 },
    paymentTerms: {
      mode: { type: String, enum: ["none", "advance", "full"], default: "advance" },
      advancePercent: { type: Number, min: 0, max: 100, default: 50 },
    },
    note: { type: String, trim: true, maxlength: 400 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

/* Payment subdoc (advance or final) */
const PaymentSchema = new Schema(
  {
    amount:      { type: Number, min: 0 }, // amount paid
    receipt:     FileMetaSchema,           // uploaded receipt (optional)
    uploadedBy:  { type: Types.ObjectId, ref: "Person" },
    uploadedAt:  { type: Date },
    verified:    { type: Boolean, default: false }, // supplier verifies
    verifiedAt:  { type: Date },
  },
  { _id: false }
);

const SupplyOrderSchema = new Schema(
  {
    material:   { type: Types.ObjectId, ref: "RawMaterial", required: true },
    supplier:   { type: Types.ObjectId, ref: "Supplier", required: true },
    quantity:   { type: Number, required: true, min: 1 },

    // ✅ IM requested date (persisted)
    needDate:   { type: Date, default: null },

    note:       { type: String, trim: true, maxlength: 400 },

    status: {
      type: String,
      enum: ["pending", "confirmed", "delivered", "received", "cancelled"],
      default: "pending",
    },

    // WHO placed the order (IM)
    orderedBy:  { type: Types.ObjectId, ref: "Person", required: true },

    // Supplier ETA + timeline stamps
    supplierEtaDate:      { type: Date, default: null },
    supplierEtaUpdatedAt: { type: Date, default: null },

    confirmedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    receivedAt:  { type: Date, default: null },

    // pricing agreed with supplier
    currency:         { type: String, default: "LKR" },
    unitPrice:        { type: Number, min: 0 },
    initialUnitPrice: { type: Number, min: 0 },

    // payment terms + receipts
    paymentMode:     { type: String, enum: ["advance", "full"], default: "advance" },
    advancePercent:  { type: Number, min: 1, max: 100, default: 50 },
    advancePayment:  PaymentSchema,
    finalPayment:    PaymentSchema,

    // received qty + receipts history
    receivedQty: { type: Number, default: 0, min: 0 },
    receipts: [
      {
        receiptId: String,
        receivedAt: Date,
        receivedBy: { type: Types.ObjectId, ref: "Person" },
        note: String,
        items: [
          {
            material: { type: Types.ObjectId, ref: "RawMaterial" },
            qtyBase: Number,
            uom: String,
            stockTxn: { type: Types.ObjectId, ref: "StockTxn" },
          },
        ],
      },
    ],
  },
  { timestamps: true }
);

SupplyOrderSchema.index({ material: 1, createdAt: -1 });

module.exports = model("SupplyOrder", SupplyOrderSchema);
