// Backend/Model/Task.js
const { Schema, model, Types } = require("mongoose");

/**
 * One task = one phase of an order (designing → printing → delivery).
 * Worker counters are updated in the controller.
 */
const TaskSchema = new Schema(
  {
    orderId:   { type: Types.ObjectId, ref: "Order", required: true, index: true },

    // UI fields
    title:       { type: String, required: true, trim: true },
    description: { type: String },
    remarks:     { type: String },

    // Phase type
    type: { type: String, enum: ["designing", "printing", "delivery"], required: true, index: true },

    // Assignment
    assignedTo: { type: Types.ObjectId, ref: "Worker", required: true, index: true },

    // Planning
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium", index: true },
    dueDate:  { type: Date },

    // Execution
    status: { type: String, enum: ["assigned", "in_progress", "blocked", "done", "cancelled"], default: "assigned", index: true },
    completedAt: Date,
  },
  { timestamps: true }
);

module.exports = model("Task", TaskSchema);
