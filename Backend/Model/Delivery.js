const { Schema, model, Types } = require("mongoose");

/**
 * Delivery lifecycle (customer-facing, meaningful):
 *  - pending_dispatch     (preparing & packing; optional)
 *  - assigned_to_rider    (driver allocated; default after assignment)
 *  - dispatched           (left shop)
 *  - out_for_delivery     (on the way)
 *  - arriving_soon        (~1–2km / few minutes)
 *  - at_location          (at address)
 *  - delivered            (completed, POD available)
 *  - attempted            (tried, not delivered – will reschedule)
 *  - delayed              (weather/vehicle/route issue; optional)
 *  - cancelled            (terminal)
 */
const DeliverySchema = new Schema(
  {
    orderId:     { type: Types.ObjectId, ref: "Order", required: true, unique: true, index: true },
    assignedTo:  { type: Types.ObjectId, ref: "Worker", required: true, index: true }, // worker_role: 'delivery'
    address:     { type: String, required: true, trim: true },
    deliveryDate:{ type: Date, required: true, index: true },
    dispatchDate:{ type: Date },      // set when dispatched
    completedAt: { type: Date },      // set when delivered

    status: {
      type: String,
      enum: [
        "pending_dispatch","assigned_to_rider","dispatched","out_for_delivery",
        "arriving_soon","at_location","delivered","attempted","delayed","cancelled"
      ],
      default: "assigned_to_rider",
      index: true
    },

    // For success/cancel forms
    distanceKm:  { type: Number, default: 0 },   // total trip distance (driver can auto/fill)
    note:        { type: String, default: "" },

    cancelReason:{ type: String, default: "" },  // e.g. "Customer didn’t answer"
    cancelNote:  { type: String, default: "" },
  },
  { timestamps: true }
);

DeliverySchema.index({ orderId: 1 }, { unique: true });

module.exports = model("Delivery", DeliverySchema);
