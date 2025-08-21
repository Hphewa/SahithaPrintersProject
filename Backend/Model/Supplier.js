const { Schema, model, Types } = require("mongoose");

const SupplierSchema = new Schema(
  {
    person_id:      { type: Types.ObjectId, ref: "Person", required: true, unique: true },
    name:           { type: String, required: true },
    nic:            String,
    phone_number:   String,
    company_name:   String,
    document_url:   String,
    supply_category:String
  },
  { timestamps: true }
);

module.exports = model("Supplier", SupplierSchema);
