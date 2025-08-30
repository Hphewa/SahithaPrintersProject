const { Schema, model, Types } = require("mongoose");

const WorkerSchema = new Schema(
  {
    person_id:   { type: Types.ObjectId, ref: "Person", required: true, unique: true },
    name:        { type: String, required: true },
    worker_role: { type: String, enum: ["designer", "worker", "delivery"], required: true },
    phone_number: String,
    address:      String,
    nic:          String,
    image_url:    String
  },
  { timestamps: true }
);

WorkerSchema.index({ worker_role: 1 });
module.exports = model("Worker", WorkerSchema);


