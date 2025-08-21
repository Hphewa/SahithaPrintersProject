const { Schema, model, Types } = require("mongoose");

const CustomerSchema = new Schema(
  {
    person_id: { type: Types.ObjectId, ref: "Person", required: true, unique: true },
    first_name: { type: String, required: true },
    last_name:  { type: String, required: true },
    phone_number: String
  },
  { timestamps: true }
);

module.exports = model("Customer", CustomerSchema);
