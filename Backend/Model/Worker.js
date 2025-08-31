// Backend/Model/Worker.js
const { Schema, model, Types } = require("mongoose");

const WorkerSchema = new Schema(
  {
    person_id:   { type: Types.ObjectId, ref: "Person", required: true, unique: true },
    name:        { type: String, required: true },
    worker_role: { type: String, enum: ["designer", "worker", "delivery"], required: true },
    phone_number: String,
    address:      String,
    nic:          String,

    // kept for compatibility with your UI (if it still sends this)
    image_url:    String,

    // === NEW ===
    task_count:        { type: Number, default: 0, min: 0 },
    profile_image_path: String, // e.g. "/uploads/workers/1693389012345-12345.jpg"
  },
  { timestamps: true }
  
);


WorkerSchema.index({ worker_role: 1 });
module.exports = model("Worker", WorkerSchema);
