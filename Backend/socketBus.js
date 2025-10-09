// A tiny global socket bus so controllers can emit without circular imports
let io = null;

function setIO(instance) {
  io = instance;
}

function emitToSupplier(supplierUserId, event, payload) {
  if (!io) return;
  io.to(`supplier:${supplierUserId}`).emit(event, payload);
}

module.exports = { setIO, emitToSupplier };

