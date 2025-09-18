// Backend/Controllers/NotificationController.js
const Notification = require("../Model/Notification");

function resolvePersonId(req) {
  return req.user?.personId || req.user?._id || req.user?.id || null;
}

// GET /api/notifications?unread=false&page=1&limit=20
exports.list = async (req, res) => {
  try {
    const me = resolvePersonId(req);
    if (!me) return res.status(401).json({ message: "Unauthorized" });

    const unread = String(req.query.unread || "").toLowerCase() === "true";
    const page = Math.max(+req.query.page || 1, 1);
    const limit = Math.max(Math.min(+req.query.limit || 20, 100), 1);

    const q = { userId: me };
    if (unread) q.readAt = null;

    const items = await Notification.find(q)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({ data: items, page, limit });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// PATCH /api/notifications/:id/read
exports.markRead = async (req, res) => {
  try {
    const me = resolvePersonId(req);
    if (!me) return res.status(401).json({ message: "Unauthorized" });

    const { id } = req.params;
    const n = await Notification.findOneAndUpdate(
      { _id: id, userId: me },
      { $set: { readAt: new Date() } },
      { new: true }
    ).lean();

    if (!n) return res.status(404).json({ message: "Not found" });
    res.json({ data: n });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// PATCH /api/notifications/read-all
exports.markAllRead = async (req, res) => {
  try {
    const me = resolvePersonId(req);
    if (!me) return res.status(401).json({ message: "Unauthorized" });

    const r = await Notification.updateMany(
      { userId: me, readAt: null },
      { $set: { readAt: new Date() } }
    );
    res.json({ updated: r.modifiedCount || 0 });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
