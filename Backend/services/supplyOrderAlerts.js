// Backend/services/supplyOrderAlerts.js
const mongoose = require("mongoose");
const Supplier = require("../Model/Supplier");         // adjust path/model name if different
const User = require("../Model/User");                 // only if you need to confirm role/email
const { createAndSend } = require("./notificationService");

/**
 * Given a supply order (doc or lean object), resolve the supplier's userId(s)
 * and send a "supply-order:new" notification with socket push.
 *
 * returns saved Notification docs[]
 */
async function alertSupplierNewOrder(order) {
  if (!order) return [];

  // 1) resolve supplier's userId
  // Common patterns:
  //   - order.supplierUserId (preferred if you store it)
  //   - order.supplier -> Supplier doc -> userId
  let supplierUserId = order.supplierUserId;

  if (!supplierUserId && order.supplier) {
    const supId = typeof order.supplier === "object" ? order.supplier._id : order.supplier;
    if (supId && mongoose.isValidObjectId(supId)) {
      const supplier = await Supplier.findById(supId).select("userId name").lean();
      supplierUserId = supplier?.userId;
    }
  }

  if (!supplierUserId) return []; // nowhere to notify

  // 2) build message
  const code =
    order.code ||
    order.orderCode ||
    `SO-${String(order._id || "").slice(-6)}`;

  const title = "New supply order received";
  const message = `Order ${code} was placed and assigned to you.`;

  // 3) action URL for supplier UI
  const actionUrl = `/supplier/supply-orders/${order._id}`;

  // 4) meta payload (optional; shown in your bell / details sheet)
  const meta = {
    orderId: order._id,
    code,
    quantity: order.quantity ?? null,
    materialName: order.material?.name ?? null,
    needDate: order.needDate ?? null,
  };

  // 5) call your existing notification service (DB + real-time emit "notification:new")
  return createAndSend({
    userIds: [String(supplierUserId)],
    type: "supply-order:new",
    title,
    message,
    orderId: order._id,
    actionUrl,
    meta,
  });
}

module.exports = { alertSupplierNewOrder };
