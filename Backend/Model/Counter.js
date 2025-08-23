// Backend/Model/Counter.js
const { Schema, model } = require("mongoose");

const CounterSchema = new Schema(
  {
    name: { type: String, unique: true, index: true }, // e.g. "quotation-25"
    seq:  { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = model("Counter", CounterSchema);
