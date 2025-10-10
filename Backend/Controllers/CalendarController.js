// Backend/Controllers/CalendarController.js
const mongoose = require("mongoose");

// Backend/Controllers/CalendarController.js
const SupplyOrder = require("../Model/SupplyOrder");

const Supplier = require("../Model/Supplier"); // ← add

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

exports.listSupplyCalendar = async (req, res) => {
   try {
     const { from, to } = req.query;
     const now = new Date();
     const start = from ? new Date(from) : new Date(now.getFullYear(), now.getMonth(), 1);
     const end   = to   ? new Date(to)   : new Date(now.getFullYear(), now.getMonth() + 1, 0);

     const inRange = {
       $or: [
         { createdAt:               { $gte: start, $lte: end } },
         { expectedDate:            { $gte: start, $lte: end } },
         { "delivery.expectedDate": { $gte: start, $lte: end } },
         { receivedAt:              { $gte: start, $lte: end } },
         { "delivery.receivedAt":   { $gte: start, $lte: end } },
         { cancelledAt:             { $gte: start, $lte: end } },
       ],
     };

     const baseFilter = { ...inRange };

     // 🔒 If caller is a supplier, show ONLY their orders
     const isSupplier =
       req.user?.role === "supplier" || (req.user?.roles || []).includes("supplier");

     if (isSupplier) {

      // Prefer supplierId on token; otherwise resolve via person_id → Supplier._id
      let supplierId = req.user?.supplierId || null;
      if (!supplierId && req.user?._id) {
        const sup = await Supplier.findOne({ person_id: req.user._id })
          .select("_id")
          .lean();
        supplierId = sup?._id || null;
      }
      if (!supplierId) {
        return res.status(401).json({ message: "Unauthorized (no supplier id)" });
      }
      baseFilter.supplier = supplierId;
     }

     const rows = await SupplyOrder.find(baseFilter)
       .select("_id supplier expectedDate createdAt receivedAt cancelledAt updatedAt status")
       .populate("supplier", "name")
       .lean();

     const events = rows.flatMap(o =>
       buildEventsFromOrder({
         ...o,
         supplierName: o?.supplier?.name || "Supplier",
       })
     );

     return res.json({ events });
   } catch (err) {
     return res.status(500).json({ message: err.message });
   }
 };

