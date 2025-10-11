// Backend/Model/Supplier.js
const { Schema, model, Types } = require("mongoose");

// Reusable file metadata (no _id for the subdoc)
const FileMetaSchema = new Schema(
  {
    url:          { type: String, trim: true }, // public path, e.g. /uploads/supplier_docs/<file>
    filename:     { type: String, trim: true }, // stored filename
    mimetype:     { type: String, trim: true },
    size:         { type: Number, min: 0 },
    originalname: { type: String, trim: true }, // original uploaded name
  },
  { _id: false }
);

const SupplierSchema = new Schema(
  {
    person_id:    { type: Types.ObjectId, ref: "Person", required: true, unique: true },
    name:         { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    company_name: { type: String, trim: true, maxlength: 150 },
    email:        { type: String, trim: true, lowercase: true, maxlength: 150 },
    phone_number: { type: String, trim: true, maxlength: 30 },
    address:      { type: String, trim: true, maxlength: 300 },
    nic:          { type: String, trim: true, maxlength: 20 },

    // Optional: if you still accept a pasted link instead of a file
    document_url: { type: String, trim: true },

    // New: uploaded file metadata (filled from req.file in controller)
    document:     FileMetaSchema,


    
    supply_categories: { type: [String], default: [] }, // NEW (multi)
  supply_category: { type: String, trim: true },      // legacy single
  },
  { timestamps: true }
);

// Helpful indexes
SupplierSchema.index({ email: 1 });
SupplierSchema.index({ company_name: 1 });
SupplierSchema.index({ name: 1 });

module.exports = model("Supplier", SupplierSchema);
