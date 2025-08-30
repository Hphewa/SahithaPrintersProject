// Backend/Model/Order.js
const { Schema, model, Types } = require("mongoose");
const Counter = require("./Counter");

const OrderSchema = new Schema(
  {
    // O25-00001
    orderNo: { type: String, unique: true, index: true },

    // Links and cached price
    quotationId: { type: Types.ObjectId, ref: "Quotation", required: true },
    customerId:  { type: Types.ObjectId, ref: "Customer",  required: true },
    productId:   { type: Types.ObjectId, ref: "Product",   required: true },
    totalPrice:  { type: Number, required: true, min: 0 }, // copy from quotation.finalPrice

    // Customer selections
    deliveryMode:   { type: String, enum: ["pickup", "delivery"], required: true },
    deliveryAddress:{ type: String }, // required when deliveryMode === 'delivery'

    // Workflow status
    status: {
      type: String,
      enum: ["submitted", "confirmed", "designing", "printing", "ready", "completed", "cancelled"],
      default: "submitted",
      index: true,
    },

    // Optional ETA / notes (manager)
    etaDate: { type: Date },
    managerNote: { type: String },

    // Payment evidence and verification
    payments: {
      advance: {
        amount: { type: Number, min: 0 },
        receiptUrl: String,
        verified: { type: Boolean, default: false },
        verifiedAt: Date,
        verifiedBy: { type: Types.ObjectId, ref: "Admin" },
      },
      final: {
        amount: { type: Number, min: 0 },
        receiptUrl: String,
        verified: { type: Boolean, default: false },
        verifiedAt: Date,
        verifiedBy: { type: Types.ObjectId, ref: "Admin" },
      },
    },
  },
  { timestamps: true }
);

// Generate OYY-##### per year (like quotations)
OrderSchema.pre("validate", async function (next) {
  try {
    if (this.orderNo) return next();
    const yy = new Date().getFullYear().toString().slice(-2);
    const c = await Counter.findOneAndUpdate(
      { name: `order-${yy}` },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
    this.orderNo = `O${yy}-${String(c.seq).padStart(5, "0")}`;
    next();
  } catch (err) { next(err); }
});

module.exports = model("Order", OrderSchema);
