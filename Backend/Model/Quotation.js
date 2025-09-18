// Backend/Model/Quotation.js
const { Schema, model, Types } = require("mongoose");
const Counter = require("./Counter");

const QuotationSchema = new Schema(
  {
    quotationNo: { type: String, unique: true, index: true }, // e.g., Q25-00001

    customerId: { type: Types.ObjectId, ref: "Customer", required: true },
    productId:  { type: Types.ObjectId, ref: "Product",  required: true },

    // Customer inputs
    quantity:    { type: Number, required: true, min: 1 },
    paperTypeId: { type: Types.ObjectId, ref: "ProductPaper" },
    sizeId:      { type: Types.ObjectId, ref: "ProductSize" },
    colorMode: { type: String, enum: ["OneColor", "TwoColor", "FourColor"] }, // optional, no default
    sides:     { type: String, enum: ["single", "double"] },                   // optional, no default
    needDate:    { type: Date },
    comments:    { type: String },
    designFileUrl: { type: String },

    // Pricing inputs set by manager (persisted)
    paperSheets: { type: Number, min: 0, default: 0 },
    extraCost:   { type: Number, min: 0, default: 0 },


    // Manager / system
    status: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
    finalPrice: { type: Number, min: 0 },
    managerNote:{ type: String },
  },
  { timestamps: true }
);

// Generate human-friendly sequential number like Q25-00001
QuotationSchema.pre("validate", async function (next) {
  try {
    if (this.quotationNo) return next();

    const yy = new Date().getFullYear().toString().slice(-2); // e.g., "25"
    const name = `quotation-${yy}`; // keep a separate counter per year

    const c = await Counter.findOneAndUpdate(
      { name },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );

    this.quotationNo = `Q${yy}-${String(c.seq).padStart(5, "0")}`;
    next();
  } catch (err) {
    next(err);
  }
});

module.exports = model("Quotation", QuotationSchema);
