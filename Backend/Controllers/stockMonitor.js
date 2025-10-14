// Backend/Controllers/stockMonitor.js
const mongoose = require("mongoose");
const dayjs = require("dayjs");
const RawMaterial = require("../Model/RawMaterial");
const StockAlert = require("../Model/StockAlert");
const StockTransaction = require("../Model/StockTransaction"); // we’ll use this for average usage
const { sendLowStockEmail } = require("../services/mailer"); // <— ADD

/** Resolve only when qty >= min * (1 + hysteresisPct) */
function currentSeverity(qty, min, criticalBelowPct = 0.5) {
  if (min <= 0) return null;
  const critEdge = Math.max(1, Math.floor(min * criticalBelowPct));
  if (qty <= critEdge) return "critical";
  if (qty < min) return "low";
  return null;
}

async function averageDailyUsage(materialId, days = 30) {
  const since = dayjs().subtract(days, "day").toDate();
  const rows = await StockTransaction.aggregate([
    { $match: { type: "consumption", createdAt: { $gte: since } } },
    { $unwind: "$items" },
    { $match: { "items.material": new mongoose.Types.ObjectId(materialId) } },
    {
      $group: {
        _id: null,
        // items.qty is negative for consumption -> take absolute
        total: {
          $sum: {
            $cond: [{ $lt: ["$items.qty", 0] }, { $multiply: ["$items.qty", -1] }, 0],
          },
        },
      },
    },
  ]);
  const total = rows[0]?.total || 0;
  return total / Math.max(1, days);
}


/** Inspect timeline to see when we last emailed; throttle to avoid spam */
function lastEmailAt(alertDoc) {
  if (!alertDoc?.timeline?.length) return null;
  const emails = alertDoc.timeline.filter(t => t?.event === "email").sort((a,b) => new Date(b.at) - new Date(a.at));
  return emails[0]?.at ? new Date(emails[0].at) : null;
}
function tooSoonSince(last, hours = 6) {
  if (!last) return false;
  const diffMs = Date.now() - new Date(last).getTime();
  return diffMs < hours * 3600 * 1000;
}

//core function that creates/updates/resolves a StockAlert for a given material and reason (e.g., "threshold" or "predicted").
async function ensureAlert(io, { material, materialName, currentQty, minLevel, reason, severity }) {
  const existing = await StockAlert.findOne({ material, reason, active: true });

  // Recovery path: mark resolved & stop
  
  if (!severity) {
    if (existing) {
      existing.status = "resolved";
      existing.active = false;
      existing.currentQty = currentQty;
      existing.timeline.push({ event: "resolved", payload: { currentQty } });
      await existing.save();
      io?.emit("stock-alert", { type: "resolved", alert: existing.toObject() });
    }
    return;
  }

  // Snoozed? don't re-emit while within snooze window
  if (existing?.status === "snoozed" && existing.snoozeUntil && existing.snoozeUntil > new Date()) return;

  // --- CREATE ---
  //create new alert (first time we see a problem)
  if (!existing) {
    const alert = await StockAlert.create({
      material, materialName, currentQty, minLevel, reason, severity,
      timeline: [{ event: "created", payload: { currentQty, severity } }],
    });

    // send the email on first creation
    try {
      await sendLowStockEmail({
        materialId: material,
        materialName,
        qty: currentQty,
        min: minLevel,
        severity,
        reason,
      });
      alert.timeline.push({ event: "email", payload: { severity, to: process.env.INVENTORY_MANAGER_EMAIL } });
      await alert.save();
    } catch (e) {
      console.error("[low-stock email] failed to send:", e.message);
    }

    io?.emit("stock-alert", { type: "created", alert: alert.toObject() });
    return;
  }

  // --- UPDATE ---
  let changed = false;
  if (existing.severity !== severity) { existing.severity = severity; changed = true; }
  if (existing.currentQty !== currentQty) { existing.currentQty = currentQty; changed = true; }

  if (changed) {
    existing.timeline.push({ event: "updated", payload: { currentQty, severity } });

    // Email rules:
    // 1) If severity escalated (e.g., from 'low' to 'critical'), email immediately.
    // 2) Otherwise, at most once every 6 hours for this alert.
    const lastSent = lastEmailAt(existing);
    const escalated = (existing.timeline || []).slice(-2).some(ev =>
      ev.event === "updated" && ev.payload?.severity === "critical"
    ) && severity === "critical";

    if (escalated || !tooSoonSince(lastSent, 6)) {
      try {
        await sendLowStockEmail({
          materialId: material,
          materialName,
          qty: currentQty,
          min: minLevel,
          severity,
          reason,
        });
        existing.timeline.push({ event: "email", payload: { severity, to: process.env.INVENTORY_MANAGER_EMAIL } });
      } catch (e) {
        console.error("[low-stock email] failed to send:", e.message);
      }
    }

    await existing.save();
    io?.emit("stock-alert", { type: "updated", alert: existing.toObject() });
  }
}
/** Call this after ANY stock change for a single material */
async function checkMaterial(io, materialId) {
  const m = await RawMaterial.findById(materialId).lean();
  if (!m) return;

  // If alerts disabled, resolve anything active and exit
  if (m.alertEnabled === false) {
    await StockAlert.updateMany(
      { material: m._id, active: true },
      {
        $set: { active: false, status: "resolved" },
        $push: { timeline: { event: "resolved", payload: { reason: "disabled" } } },
      }
    );
    return;
  }

  const qty = Number(m.quantity || 0);
  const min = Number(m.reorderLevel || 0);

  const sev = currentSeverity(qty, min, m.criticalBelowPct ?? 0.5);

  // prediction
  const avg = await averageDailyUsage(m._id, 30);
  const daysLeft = avg > 0 ? qty / avg : Infinity;
  const predictRisk = daysLeft < (m.safeStockDays || 7);

  // Hysteresis recovery
  const recoverPoint = min * (1 + (m.hysteresisPct ?? 0.05));
  if (!sev && !predictRisk && qty >= recoverPoint) {
    await ensureAlert(io, { material: m._id, materialName: m.name, currentQty: qty, minLevel: min, reason: "threshold", severity: null });
    await ensureAlert(io, { material: m._id, materialName: m.name, currentQty: qty, minLevel: min, reason: "predicted", severity: null });
    return;
  }

  if (sev) {
    await ensureAlert(io, { material: m._id, materialName: m.name, currentQty: qty, minLevel: min, reason: "threshold", severity: sev });
  }
  if (predictRisk) {
    await ensureAlert(io, { material: m._id, materialName: m.name, currentQty: qty, minLevel: min, reason: "predicted", severity: "at-risk" });
  }
}

/** Optional: nightly recheck of all materials */
async function nightlyRecheck(io) {
  const ids = await RawMaterial.find().select("_id").lean();
  for (const { _id } of ids) await checkMaterial(io, _id);
}

module.exports = { checkMaterial, nightlyRecheck };
