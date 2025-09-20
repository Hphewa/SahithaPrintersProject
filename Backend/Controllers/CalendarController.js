// Backend/Controllers/CalendarController.js
const mongoose = require("mongoose");

// Backend/Controllers/CalendarController.js
const SupplyOrder = require("../Model/SupplyOrder");

const COLOR = {
  order_placed:      "#3b82f6", // blue
  expected_delivery: "#8b5cf6", // purple
  received:          "#10b981", // green
  cancelled:         "#ef4444", // red
};

function asEvent({ id, title, date, type, extra = {} }) {
  if (!date) return null;
  return {
    id: `${id}_${type}_${new Date(date).toISOString()}`,
    title,
    start: date,
    allDay: true,
    color: COLOR[type] || "#64748b",
    extendedProps: { type, ...extra },
  };
}

function buildEventsFromOrder(o) {
  const events = [];
  const supplierName =
    o.supplierName ||
    (o.supplier && o.supplier.name) ||
    (o.supplierId && o.supplierId.name) ||
    "Supplier";

  // 1) order placed
  events.push(
    asEvent({
      id: o._id,
      title: `Order placed • ${supplierName}`,
      date: o.createdAt,
      type: "order_placed",
      extra: { orderId: o._id, status: o.status, supplierName },
    })
  );

  // 2) expected delivery (supplier can change ETA; we just read current field)
  const eta =
    o.expectedDate ||
    (o.delivery && o.delivery.expectedDate) ||
    o.eta ||
    null;
  events.push(
    asEvent({
      id: o._id,
      title: `Expected Delivery • ${supplierName}`,
      date: eta,
      type: "expected_delivery",
      extra: { orderId: o._id, status: o.status, supplierName },
    })
  );

  // 3) received (actual)
  const receivedAt =
    o.receivedAt || (o.delivery && o.delivery.receivedAt) || null;
  events.push(
    asEvent({
      id: o._id,
      title: `Received • ${supplierName}`,
      date: receivedAt,
      type: "received",
      extra: { orderId: o._id, status: o.status, supplierName },
    })
  );

  // 4) cancelled
  if ((o.status && String(o.status).toLowerCase() === "cancelled") || o.cancelledAt) {
    events.push(
      asEvent({
        id: o._id,
        title: `Cancelled • ${supplierName}`,
        date: o.cancelledAt || o.updatedAt || o.createdAt,
        type: "cancelled",
        extra: { orderId: o._id, status: o.status, supplierName },
      })
    );
  }

  return events.filter(Boolean);
}

// GET /api/calendar/supply?from=YYYY-MM-DD&to=YYYY-MM-DD&role=...
exports.listSupplyCalendar = async (req, res) => {
  try {
    const { from, to, role } = req.query;
    const now = new Date();
    const start = from ? new Date(from) : new Date(now.getFullYear(), now.getMonth(), 1);
    const end   = to   ? new Date(to)   : new Date(now.getFullYear(), now.getMonth() + 1, 0);

    // include orders where any relevant date falls in range
    const inRange = {
      $or: [
        { createdAt: { $gte: start, $lte: end } },
        { expectedDate: { $gte: start, $lte: end } },
        { "delivery.expectedDate": { $gte: start, $lte: end } },
        { receivedAt: { $gte: start, $lte: end } },
        { "delivery.receivedAt": { $gte: start, $lte: end } },
        { cancelledAt: { $gte: start, $lte: end } },
      ],
    };

    const q = { ...inRange };

    // scope for supplier if your auth provides supplierId
    if ((role === "supplier" || req.user?.role === "supplier") && req.user?.supplierId) {
      q.supplierId = req.user.supplierId;
    }

    const orders = await SupplyOrder.find(q).lean();
    const events = orders.flatMap(buildEventsFromOrder);

    res.json({ ok: true, events });
  } catch (err) {
    console.error("listSupplyCalendar error:", err);
    res.status(500).json({ ok: false, error: err.message || "Failed to load calendar events" });
  }
};
