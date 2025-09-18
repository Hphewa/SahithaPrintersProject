// Backend/realtime/emitters.js
const { getIO } = require("./socket");

function emitToRooms(eventName, payload, rooms = []) {
  const io = getIO();
  rooms.forEach((r) => io.to(r).emit(eventName, payload));
}

function notifyUsers(eventName, payload, userIds = []) {
  const rooms = (userIds || []).map((id) => `user:${id}`);
  emitToRooms(eventName, payload, rooms);
}

module.exports = { emitToRooms, notifyUsers };
