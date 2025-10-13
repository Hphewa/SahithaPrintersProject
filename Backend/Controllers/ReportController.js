//Gathers all the data for a given month (alerts opened/resolved, category summaries, top at-risk items, predicted stockouts, current snapshot, etc.) and returns a single structured JSON payload for the UI and for the PDF.
const dayjs = require("dayjs");
const mongoose = require("mongoose");
const RawMaterial = require("../Model/RawMaterial");
const StockAlert = require("../Model/StockAlert");
const StockTransaction = require("../Model/StockTransaction");

// Parse ?month=YYYY-MM (defaults to current month)
//If a valid YYYY-MM is provided, use that month; otherwise use the current month.
function monthRange(monthStr) {
  const start = monthStr && /^\d{4}-\d{2}$/.test(monthStr)
    ? dayjs(`${monthStr}-01`)
    : dayjs().startOf("month");
  const end = start.endOf("month");
  return {
    start: start.toDate(),
    end: end.toDate(),
    label: start.format("YYYY/MM"),
    daysInMonth: end.date(),
  };
}

// Average daily consumption per material over last 30 days
async function avgDailyUsageLast30() {
  const since = dayjs().subtract(30, "day").toDate();
  const agg = await StockTransaction.aggregate([
    { $match: { type: "consumption", createdAt: { $gte: since } } },
    { $unwind: "$items" },
    { $match: { "items.qty": { $lt: 0 } } },
    {
      $group: {
        _id: "$items.material",
        total: { $sum: { $multiply: ["$items.qty", -1] } },
      },
    },
  ]);
  const m = new Map();
  for (const row of agg) m.set(String(row._id), Number(row.total || 0) / 30);
  return m;
}

// GET /api/reports/inventory-monthly?month=YYYY-MM
exports.inventoryMonthly = async (req, res) => {
  try {
    const { month } = req.query;
    const { start, end, label, daysInMonth } = monthRange(month);//Resolve the month window and some helpers.

    // 1) Snapshot of all materials
    //Load every SKU (for category summaries, risk lists, and snapshot).

//Build a quick map by _id to join with alerts.
    const materials = await RawMaterial.find().lean();
    const matsById = new Map(materials.map(m => [String(m._id), m]));

    // 2) Alerts opened/closed in the month
    //opened: any alert created during the month.

//resolved: any alert that became “resolved” during the month.

    const [opened, resolved] = await Promise.all([
      StockAlert.find({ createdAt: { $gte: start, $lte: end } }).lean(),
      StockAlert.find({ status: "resolved", updatedAt: { $gte: start, $lte: end } }).lean(),
    ]);

    // 3) Counts for charts
    //Bucket “opened” alerts by category (for the bar chart).

      //Also count severities if you need that KPI.
    const severityCounts = { critical: 0, low: 0, atRisk: 0 };
    const alertsByCategory = {};
    for (const a of opened) {
      const m = matsById.get(String(a.material)) || {};
      const cat = m.category || "Other";
      alertsByCategory[cat] = (alertsByCategory[cat] || 0) + 1;
      const sev = (a.severity || "").toLowerCase();
      if (sev === "critical") severityCounts.critical++;
      else if (sev === "low") severityCounts.low++;
      else if (sev === "at-risk" || sev === "atrisk") severityCounts.atRisk++;
    }

    // 4) Daily trend within the month
    //Two arrays sized to the month: how many alerts opened vs resolved each day.
    const labels = Array.from({ length: daysInMonth }, (_, i) => String(i + 1));
    const created = Array.from({ length: daysInMonth }, () => 0);
    const resolvedPerDay = Array.from({ length: daysInMonth }, () => 0);
    for (const a of opened) created[dayjs(a.createdAt).date() - 1] += 1;
    for (const a of resolved) resolvedPerDay[dayjs(a.updatedAt).date() - 1] += 1;

    // 5) Category summary from snapshot
    //For each category: count SKUs, sum qty, count how many are below min and critical, compute % below min.
    const catMap = {};
    for (const m of materials) {
      const cat = m.category || "Other";
      if (!catMap[cat]) catMap[cat] = { category: cat, skus: 0, totalQty: 0, below: 0, critical: 0 };
      const row = catMap[cat];
      row.skus += 1;
      row.totalQty += Number(m.quantity || 0);

      const min = Number(m.reorderLevel || 0);
      const qty = Number(m.quantity || 0);
      const critEdge = Math.max(1, Math.floor(min * (m.criticalBelowPct ?? 0.5)));
      if (qty < min) row.below += 1;
      if (qty <= critEdge && min > 0) row.critical += 1;
    }
    const categorySummary = Object.values(catMap).map(r => ({
      ...r,
      percentBelow: r.skus ? Math.round((r.below / r.skus) * 100) : 0,
    }));

    // 6) Average usage (for Days of Cover / predictions)
    const usageMap = await avgDailyUsageLast30();

    // 7) Top at-risk (snapshot)
    const topAtRisk = materials
      .filter(m => {
        const min = Number(m.reorderLevel || 0);
        const qty = Number(m.quantity || 0);
        if (min <= 0) return false;
        const critEdge = Math.max(1, Math.floor(min * (m.criticalBelowPct ?? 0.5)));
        return qty < min || qty <= critEdge;
      })
      .map(m => {
        const avg = usageMap.get(String(m._id)) || 0;
        const daysOfCover = avg > 0 ? Number(m.quantity || 0) / avg : null;
        return {
          materialId: m.materialId,
          name: m.name,
          category: m.category,
          uom: m.uom,
          quantity: m.quantity,
          reorderLevel: m.reorderLevel,
          severity:
            (m.quantity || 0) <= Math.max(1, Math.floor((m.reorderLevel || 0) * (m.criticalBelowPct ?? 0.5)))
              ? "critical" : "low",
          daysOfCover,
          reorderQty: m.reorderQty || Math.max(0, (m.reorderLevel || 0) - (m.quantity || 0)),
        };
      })
      .sort((a, b) => {
        const rank = s => (s === "critical" ? 0 : 1);
        const r = rank(a.severity) - rank(b.severity);
        if (r !== 0) return r;
        const ad = a.daysOfCover ?? Infinity;
        const bd = b.daysOfCover ?? Infinity;
        if (ad !== bd) return ad - bd;
        const ar = (a.quantity || 0) / Math.max(1, a.reorderLevel || 1);
        const br = (b.quantity || 0) / Math.max(1, b.reorderLevel || 1);
        return ar - br;
      })
      .slice(0, 15);

    // 8) Predicted stockouts within 7 days
    const predictedStockouts = materials
      .map(m => {
        const avg = usageMap.get(String(m._id)) || 0;
        const daysOfCover = avg > 0 ? Number(m.quantity || 0) / avg : null;
        return {
          materialId: m.materialId,
          name: m.name,
          uom: m.uom,
          quantity: m.quantity,
          daysOfCover,
          reorderQty: m.reorderQty || Math.max(0, (m.reorderLevel || 0) - (m.quantity || 0)),
        };
      })
      .filter(r => r.daysOfCover != null && r.daysOfCover < 7)
      .sort((a, b) => a.daysOfCover - b.daysOfCover);

    // 9) KPIs
    //Key numbers for the header.
    const kpis = {
      totalSkus: materials.length,
      alertsOpened: opened.length,
      alertsResolved: resolved.length,
      avgDaysOfCover: null,
    };

    // 10) Current raw-material snapshot
    //Flattens SKUs into simple rows with computed severity for the UI/PDF.
    const materialsSnapshot = materials.map(m => {
      const min = Number(m.reorderLevel || 0);
      const qty = Number(m.quantity || 0);
      const critEdge = Math.max(1, Math.floor(min * (m.criticalBelowPct ?? 0.5)));
      const severity = min > 0 && qty <= critEdge ? "critical" : (qty < min ? "low" : "ok");
      return {
        materialId: m.materialId,
        name: m.name,
        category: m.category || "Other",
        uom: m.uom,
        quantity: qty,
        reorderLevel: min,
        severity,
      };
    });
    //A clean, single payload the frontend can render (and pass into the PDF maker).
    return res.json({
      ok: true,
      data: {
        monthLabel: label,
        kpis,
        severityCounts,       // kept (not used on UI now, but harmless)
        alertsByCategory,
        trend: { days: labels, created, resolved: resolvedPerDay },
        categorySummary,
        topAtRisk,
        predictedStockouts,
        materialsSnapshot,
      },
    });
  } catch (err) {
    console.error("inventoryMonthly error:", err);
    return res.status(500).json({ ok: false, message: err.message || "Server error" });
  }
};
