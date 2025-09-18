// Backend/realtime/socket.js
const jwt = require("jsonwebtoken");

let io;

/** Initialize Socket.IO on the provided HTTP server */
function initIO(server) {
  io = require("socket.io")(server, {
    cors: { origin: "http://localhost:3000", methods: ["GET", "POST"], credentials: false },
  });

  io.on("connection", (socket) => {
    // Optional auth (JWT in auth.token) → join user room
    try {
      const token = socket.handshake.auth?.token || "";
      if (token) {
        const payload = jwt.verify(token, process.env.JWT_SECRET || "dev_secret");
        // prefer personId if present; else id/_id
        const uid = String(payload?.personId || payload?.id || payload?._id || "");
        if (uid) socket.join(uid);
      }
    } catch {}

    socket.on("disconnect", () => {});
  });
}

function getIO() {
  if (!io) throw new Error("Socket.IO not initialized");
  return io;
}

/** Emit to a set of person/user ids */
function emitToUsers(userIds = [], event, payload) {
  if (!io || !Array.isArray(userIds) || userIds.length === 0) return;
  userIds.forEach((uid) => {
    const room = String(uid);
    io.to(room).emit(event, payload);
  });
}

module.exports = { initIO, getIO, emitToUsers };
