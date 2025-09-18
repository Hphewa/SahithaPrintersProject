// Backend/services/notificationService.js
const Notification = require("../Model/Notification");
const { emitToUsers } = require("../realtime/socket");

/**
 * Create notifications for many users, save to DB, and push via sockets.
 * returns: saved docs array
 */
async function createAndSend({
  userIds = [],
  type = "event",
  title = "",
  message = "",
  taskId = null,
  orderId = null,
  actionUrl = "",
  meta = {},
}) {
  const ids = (userIds || []).filter(Boolean).map(String);
  if (ids.length === 0) return [];

  const docs = ids.map((uid) => ({
    userId: uid,
    type,
    title,
    message,
    taskId,
    orderId,
    actionUrl,
    meta,
  }));

  const saved = await Notification.insertMany(docs);
  // push real-time to each recipient (the bell listens on "notification:new")
  emitToUsers(ids, "notification:new", saved.map((x) => x.toObject?.() || x));

  return saved;
}

module.exports = { createAndSend };
