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

// (kept for future use)
const PaymentPhaseSchema = new Schema({
  status: { type: String, enum: ["not_required", "due", "uploaded", "verified", "rejected"], default: "not_required" },
  amountExpected: { type: Number, min: 0, default: 0 },
  amountPaid:     { type: Number, min: 0, default: 0 },
  receiptPath:    { type: String, trim: true },
  uploadedAt:     { type: Date },
  uploadedBy:     { type: Types.ObjectId, ref: "Person" },
  verifiedAt:     { type: Date },
  verifiedBy:     { type: Types.ObjectId, ref: "Supplier" },
  verifyNote:     { type: String, trim: true, maxlength: 400 },
}, { _id: false });

const OfferSchema = new Schema({
  actor:   { type: String, enum: ["supplier", "im"], required: true },
  unitPrice: { type: Number, min: 0 },
  paymentTerms: {
    mode: { type: String, enum: ["none", "advance", "full"], default: "advance" },
    advancePercent: { type: Number, min: 0, max: 100, default: 50 },
  },
  note: { type: String, trim: true, maxlength: 400 },
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

/* Payment subdoc (advance or final) */
const PaymentSchema = new Schema(
  {
    amount:      { type: Number, min: 0 }, // amount uploaded by IM
    receipt:     FileMetaSchema,
    uploadedBy:  { type: Types.ObjectId, ref: "Person" },
    uploadedAt:  { type: Date },

    verified:    { type: Boolean, default: false }, // supplier verification
    verifiedAt:  { type: Date },

    // explicit rejection
    rejected:      { type: Boolean, default: false },
    rejectedAt:    { type: Date },
    rejectionNote: { type: String, trim: true, maxlength: 400 },

    // NEW: IM uploaded (or re-uploaded) and now supplier must review
    needsReview: { type: Boolean, default: false },
  },
  { _id: false }
);

const SupplyOrderSchema = new Schema(
  {
    material:   { type: Types.ObjectId, ref: "RawMaterial", required: true },
    supplier:   { type: Types.ObjectId, ref: "Supplier", required: true },
    quantity:   { type: Number, required: true, min: 1 },

    needDate:   { type: Date },
    note:       { type: String, trim: true, maxlength: 400 },

    status: {
      type: String,
      enum: ["pending", "confirmed", "delivered", "received", "cancelled"],
      default: "pending",
    },

    orderedBy:  { type: Types.ObjectId, ref: "Person", required: true },

    supplierEtaDate:      { type: Date },
    supplierEtaUpdatedAt: { type: Date },

    confirmedAt: { type: Date },
    deliveredAt: { type: Date },
    receivedAt:  { type: Date },

    currency:   { type: String, default: "LKR" },
    unitPrice:  { type: Number, min: 0 },
    initialUnitPrice: { type: Number, min: 0 },

    paymentMode: { type: String, enum: ["advance", "full"], default: "advance" },
    advancePercent: { type: Number, min: 1, max: 100, default: 50 },

    advancePayment: PaymentSchema,
    finalPayment:   PaymentSchema,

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

// ⬇️ add this block here
SupplyOrderSchema.pre("save", function (next) {
  const qty = Number(this.quantity || 0);
  const rcv = Number(this.receivedQty || 0);
  if (rcv > qty) return next(new Error("receivedQty cannot exceed ordered quantity"));
  next();
});


SupplyOrderSchema.index({ material: 1, createdAt: -1 });

module.exports = model("SupplyOrder", SupplyOrderSchema);
