// Backend/Controllers/OReportController.js
const Order = require("../Model/Order");
const Quotation = require("../Model/Quotation");
const Customer = require("../Model/Customer");

function monthRange(year, month) {
  const start = new Date(Number(year), Number(month) - 1, 1);
  const end   = new Date(Number(year), Number(month), 1);
  return { start, end };
}
function asMap(arr, key = "_id", val = "count") {
  const o = {}; (arr || []).forEach(r => { o[String(r[key])] = r[val]; });
  return o;
}

// ...imports + helpers unchanged

async function monthly(req, res) {
  try {
    const now = new Date();
    const year  = Number(req.query.year  || now.getFullYear());
    const month = Number(req.query.month || (now.getMonth() + 1));
    const { start, end } = monthRange(year, month);

    const [totalCustomers, totalOrders, totalQuotations] = await Promise.all([
      Customer.countDocuments({}),
      Order.countDocuments({}),
      Quotation.countDocuments({}),
    ]);

    const [newCustomers, newOrders, newQuotations] = await Promise.all([
      Customer.countDocuments({ createdAt: { $gte: start, $lt: end } }),
      Order.countDocuments({    createdAt: { $gte: start, $lt: end } }),
      Quotation.countDocuments({createdAt: { $gte: start, $lt: end } }),
    ]);

    const ordersByStatusAgg = await Order.aggregate([
      { $match: { createdAt: { $gte: start, $lt: end } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);
    const ordersByStatus = {
      submitted: 0, confirmed: 0, designing: 0, printing: 0, ready: 0, completed: 0, cancelled: 0,
      ...asMap(ordersByStatusAgg),
    };

    // ✅ pickup vs delivery counts (for this month)
    const byModeAgg = await Order.aggregate([
      { $match: { createdAt: { $gte: start, $lt: end } } },
      { $group: { _id: "$deliveryMode", count: { $sum: 1 } } },
    ]);
    const ordersByDeliveryMode = { pickup: 0, delivery: 0, ...asMap(byModeAgg) };

    const ordersDailyAgg = await Order.aggregate([
      { $match: { createdAt: { $gte: start, $lt: end } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    const quotesByStatusAgg = await Quotation.aggregate([
      { $match: { createdAt: { $gte: start, $lt: end } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);
    const quotationsByStatus = { pending: 0, accepted: 0, rejected: 0, ...asMap(quotesByStatusAgg) };

    const quotesDailyAgg = await Quotation.aggregate([
      { $match: { createdAt: { $gte: start, $lt: end } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    const revenueAgg = await Order.aggregate([
      { $match: { status: "completed", updatedAt: { $gte: start, $lt: end } } },
      { $group: { _id: null, sum: { $sum: "$totalPrice" }, count: { $sum: 1 } } },
    ]);

    res.json({
      ok: true,
      data: {
        meta: { year, month, start, end },
        totals: { customers: totalCustomers, orders: totalOrders, quotations: totalQuotations },
        monthNew: { customers: newCustomers, orders: newOrders, quotations: newQuotations },
        orders: {
          byStatus: ordersByStatus,
          byDeliveryMode: ordersByDeliveryMode,   // ✅ new
          daily: ordersDailyAgg.map(d => ({ date: d._id, count: d.count })),
          completedThisMonth: revenueAgg[0]?.count || 0,
          revenueThisMonth:   revenueAgg[0]?.sum   || 0,
        },
        quotations: {
          byStatus: quotationsByStatus,
          daily: quotesDailyAgg.map(d => ({ date: d._id, count: d.count })),
        },
      },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, message: e.message });
  }
}

module.exports = { monthly };
