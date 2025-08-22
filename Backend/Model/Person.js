const { Schema, model } = require("mongoose");

const PersonSchema = new Schema(
  {
    usermail: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password_hash: { type: String, required: true },
    status: { type: String, enum: ["active", "disabled"], default: "active" },
    lastLoginAt: Date,
    loginCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// ✅ Removed PersonSchema.index(...) to avoid duplicate index

module.exports = model("Person", PersonSchema);
