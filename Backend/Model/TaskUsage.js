// Backend/Model/TaskUsage.js
const { Schema, model, Types } = require("mongoose");

const ItemSchema = new Schema(
  {
    material: { type: Types.ObjectId, ref: "RawMaterial", required: true },
    qty: { type: Number, required: true, min: 0 },
    note: String,
  },
  { _id: false }
);

const TaskUsageSchema = new Schema(
  {
    task: { type: Types.ObjectId, ref: "Task", required: true, index: true },
    orderId: { type: Types.ObjectId, ref: "Order", required: true, index: true },
    items: { type: [ItemSchema], default: [] },
    note: String,

    status: {
      type: String,
      enum: ["draft", "pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },

    submittedBy: { type: Types.ObjectId, ref: "Person" },
    submittedAt: Date,

    verifiedBy: { type: Types.ObjectId, ref: "Person" },
    verifiedAt: Date,
    verifierNote: String,
  },
  { timestamps: true }
);

module.exports = model("TaskUsage", TaskUsageSchema);
