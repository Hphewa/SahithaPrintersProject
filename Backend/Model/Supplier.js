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

    // e.g. "Paper", "Ink" — must match your RawMaterial.category on create
    supply_category: { type: String, trim: true },
  },
  { timestamps: true }
);

// Helpful indexes
SupplierSchema.index({ email: 1 });
SupplierSchema.index({ company_name: 1 });
SupplierSchema.index({ name: 1 });

/**
 * CASCADE DELETE:
 * When a supplier is deleted, remove all SupplierMaterial links for that supplier
 * so the IM supplier picker never shows materials without a supplier.
 *
 * Hooks below will trigger for:
 *  - findByIdAndDelete
 *  - findOneAndDelete
 *  - deleteOne({ _id: ... })
 */
async function cascadeDeleteSupplierMaterials(filter) {
  // Require inside the hook to avoid circular dependency on initial load
  const SupplierMaterial = require("./SupplierMaterial");
  const Supplier = require("./Supplier");

  // Resolve the supplier being deleted (hook filter contains the criteria)
  const doc = await Supplier.findOne(filter).select("_id").lean();
  if (!doc?._id) return;

  await SupplierMaterial.deleteMany({ supplier: doc._id });
}

SupplierSchema.pre("findOneAndDelete", async function(next) {
  try { await cascadeDeleteSupplierMaterials(this.getFilter()); next(); }
  catch (err) { next(err); }
});

SupplierSchema.pre("deleteOne", { document: false, query: true }, async function(next) {
  try { await cascadeDeleteSupplierMaterials(this.getFilter()); next(); }
  catch (err) { next(err); }
});

// If you ever delete via the document instance: await doc.deleteOne()
SupplierSchema.pre("deleteOne", { document: true, query: false }, async function(next) {
  try {
    const SupplierMaterial = require("./SupplierMaterial");
    await SupplierMaterial.deleteMany({ supplier: this._id });
    next();
  } catch (err) { next(err); }
});
//** Cascade delete SupplierMaterial links when a Supplier is deleted */
SupplierSchema.post("findOneAndDelete", async function (doc, next) {
  try {
    if (doc && doc._id) {
      // require here to avoid circular import at module load time
      const SupplierMaterial = require("./SupplierMaterial");
      await SupplierMaterial.deleteMany({ supplier: doc._id });
    }
    next();
  } catch (e) {
    next(e);
  }
});

module.exports = model("Supplier", SupplierSchema);
