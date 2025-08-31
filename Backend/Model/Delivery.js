// Backend/Model/Delivery.js
const { Schema, model, Types } = require("mongoose");

const DeliverySchema = new Schema(
  {
    orderId:   { type: Types.ObjectId, ref: "Order", required: true, unique: true, index: true },
    assignedTo:{ type: Types.ObjectId, ref: "Worker", required: true, index: true }, // role: 'delivery'
    address:   { type: String, required: true, trim: true },
    deliveryDate: { type: Date, required: true, index: true },
    dispatchDate: { type: Date },   // set when driver starts
    completedAt: { type: Date },    // set when delivered
    status: { 
      type: String,
      enum: ["assigned", "in_transit", "delivered", "cancelled"],
      default: "assigned",
      index: true
    },
    note: { type: String }
  },
  { timestamps: true }
);

DeliverySchema.index({ orderId: 1 }, { unique: true });

module.exports = model("Delivery", DeliverySchema);
