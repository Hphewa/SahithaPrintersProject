// Backend/Model/Notification.js
const mongoose = require("mongoose");

const NotificationSchema = new mongoose.Schema(
  {
    // Person/User id that should receive this notification
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true, ref: "Person" },

    type: { type: String, default: "event" },
    title: { type: String, required: true },
    message: { type: String, required: true },

    // quick linking
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task" },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },

    actionUrl: { type: String },
    meta: { type: Object },

    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

NotificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", NotificationSchema);
