// Backend/Model/TaskMaterialUsage.js
const { Schema, model, Types } = require("mongoose");

const UsageItemSchema = new Schema({
  materialId: { type: Types.ObjectId, ref: "RawMaterial", required: true },
  name:       { type: String, required: true },     // snapshot (if names change later)
  quantity:   { type: Number, required: true, min: 0 },
  unit:       { type: String, default: "" },        // optional snapshot
});

const TaskMaterialUsageSchema = new Schema(
  {
    taskId:  { type: Types.ObjectId, ref: "Task", required: true, index: true, unique: true },
    orderId: { type: Types.ObjectId, ref: "Order", required: true, index: true },
    items:   { type: [UsageItemSchema], default: [] },
    note:    { type: String, default: "" },
    createdBy: { type: Types.ObjectId, ref: "Worker", required: true },
  },
  { timestamps: true }
);

module.exports = model("TaskMaterialUsage", TaskMaterialUsageSchema);
