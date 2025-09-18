const mongoose = require("mongoose");

const StockAlertSchema = new mongoose.Schema({
  material:     { type: mongoose.Schema.Types.ObjectId, ref: "RawMaterial", required: true },
  materialName: { type: String, required: true },
  currentQty:   { type: Number, required: true },
  minLevel:     { type: Number, required: true },

  // 'low' (below min), 'critical' (<< min), 'at-risk' (prediction), 'recovered'
  severity:     { type: String, enum: ["low","critical","at-risk","recovered"], required: true },

  // why it fired
  reason:       { type: String, enum: ["threshold","predicted","manual"], default: "threshold" },

  status:       { type: String, enum: ["open","ack","snoozed","resolved"], default: "open" },
  active:       { type: Boolean, default: true },         // for unique partial index
  snoozeUntil:  { type: Date },

  timeline: [{
    at:      { type: Date, default: Date.now },
    event:   { type: String },     // created, ack, snoozed, resolved, updated
    payload: { type: Object }
  }],
}, { timestamps: true });

// prevent duplicates while active (1 active alert per material+reason)
StockAlertSchema.index(
  { material: 1, reason: 1 },
  { unique: true, partialFilterExpression: { active: true } }
);

module.exports = mongoose.model("StockAlert", StockAlertSchema);
