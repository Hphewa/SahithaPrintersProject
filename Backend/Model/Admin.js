const { Schema, model, Types } = require("mongoose");

const AdminSchema = new Schema(
  {
    person_id:  { type: Types.ObjectId, ref: "Person", required: true, unique: true },
    name:       { type: String, required: true },
    admin_role: { type: String, enum: ["owner", "order_manager", "inventory_manager"], required: true },
    phone_number: String
  },
  { timestamps: true }
);

AdminSchema.index({ admin_role: 1 });
module.exports = model("Admin", AdminSchema);
