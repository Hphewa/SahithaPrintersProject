const StockAlert = require("../Model/StockAlert");

exports.list = async (req, res) => {
  const { status = "open" } = req.query;
  const q = status === "all" ? {} : { status };
  const rows = await StockAlert.find(q).sort({ updatedAt: -1 });
  res.json(rows);
};

exports.ack = async (req, res) => {
  const a = await StockAlert.findById(req.params.id);
  if (!a) return res.sendStatus(404);
  a.status = "ack";
  a.timeline.push({ event: "ack" });
  await a.save();
  req.app.get("io")?.emit("stock-alert", { type: "updated", alert: a.toObject() });
  res.json(a);
};

exports.snooze = async (req, res) => {
  const { minutes = 60 } = req.body || {};
  const a = await StockAlert.findById(req.params.id);
  if (!a) return res.sendStatus(404);
  a.status = "snoozed";
  a.snoozeUntil = new Date(Date.now() + minutes * 60 * 1000);
  a.timeline.push({ event: "snoozed", payload: { minutes } });
  await a.save();
  req.app.get("io")?.emit("stock-alert", { type: "updated", alert: a.toObject() });
  res.json(a);
};

exports.resolve = async (req, res) => {
  const a = await StockAlert.findById(req.params.id);
  if (!a) return res.sendStatus(404);
  a.status = "resolved";
  a.active = false;
  a.timeline.push({ event: "resolved", payload: { by: req.user?._id } });
  await a.save();
  req.app.get("io")?.emit("stock-alert", { type: "resolved", alert: a.toObject() });
  res.json(a);
};
