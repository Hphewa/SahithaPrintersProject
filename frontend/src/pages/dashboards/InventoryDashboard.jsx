// src/pages/dashboards/InventoryDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listRawMaterials } from "../../services/api";
import NotificationBell from "../../components/NotificationBell";
import SupplyCalendarMini from "../../components/SupplyCalendarMini";

const NAVY = "#0B2A6B";
const RISK_MULTIPLIER = 1.5; // At-risk = qty <= min * 1.5 (but > min)
const VERIFY_USAGE_PATH = "/inventory/usages";  // <-- adjust if your route differs

export default function InventoryDashboard() {
  // Raw materials (for KPI)
  const [materials, setMaterials] = useState([]);
  const [matLoading, setMatLoading] = useState(true);
  const [matErr, setMatErr] = useState("");

  useEffect(() => {
    loadMaterials();
  }, []);

  async function loadMaterials() {
    setMatLoading(true);
    setMatErr("");
    try {
      const res = await listRawMaterials();
      const arr = Array.isArray(res) ? res : res?.data || [];
      setMaterials(arr);
    } catch (e) {
      setMatErr(e?.response?.data?.message || e.message || "Failed to load materials");
    } finally {
      setMatLoading(false);
    }
  }

  /* ---------- KPIs from raw materials ---------- */
  const kpis = useMemo(() => {
    let total = 0;
    let critical = 0; // qty <= 0
    let low = 0;      // 0 < qty <= min
    let risk = 0;     // min < qty <= min * 1.5
    for (const r of materials) {
      const q = Number(r?.quantity);
      const rl = Number(r?.reorderLevel);
      if (!Number.isFinite(q) || !Number.isFinite(rl)) continue;
      total++;
      if (q <= 0) critical++;
      else if (q <= rl) low++;
      else if (rl > 0 && q <= rl * RISK_MULTIPLIER) risk++;
    }
    return { total, critical, low, risk };
  }, [materials]);

  return (
    <div className="mx-auto max-w-7xl w-full px-3 sm:px-6 lg:px-8 py-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="font-bold text-[clamp(20px,2.6vw,32px)]" style={{ color: NAVY }}>
            Inventory Overview
          </h1>
          <p className="opacity-70 text-sm">
            Your daily control center for stock health and supplier activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <NotificationBell />
          <Link className="btn btn-sm btn-outline" to="/inventory/charts">
            Stock Charts
          </Link>
          <Link className="btn btn-sm" to="/inventory/reports/supply-monthly">
            Reports &amp; Insights
          </Link>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
        <KpiCard label="Total Materials" value={matLoading ? "…" : kpis.total} />
        <KpiCard label="Critical (0 qty)" value={kpis.critical} tone="red" />
        <KpiCard label="Low (≤ Min)" value={kpis.low} tone="amber" />
        <KpiCard label="At-risk (≤ 1.5× Min)" value={kpis.risk} tone="sky" />
      </div>

      {/* Quick Actions */}
      <div className="mt-4 rounded-2xl bg-white shadow p-4 border" style={{ borderColor: "#eef1f5" }}>
        <div className="flex items-center gap-2 mb-3">
          <h2 className="font-semibold" style={{ color: NAVY }}>Quick Actions</h2>
          <span className="text-xs text-slate-500">Add or manage inventory fast</span>
          {!matLoading && (
            <span className="ml-auto text-xs text-slate-500">
              {kpis.critical + kpis.low + kpis.risk} items need attention
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <ActionButton to="/inventory/raw-materials/new" primary>+ New Material</ActionButton>
          <ActionButton to="/inventory/raw-materials">Manage Materials</ActionButton>
          <ActionButton to="/inventory/products/new" primary>+ New Product</ActionButton>
          <ActionButton to="/inventory/products">Manage Products</ActionButton>
          <ActionButton to="/inventory/suppliers">Suppliers</ActionButton>
          <ActionButton to="/inventory/supply-orders/new" primary>+ New Purchase Order</ActionButton>
        </div>
      </div>

      {/* Callout: Verify Material Usage */}
      <section
        className="mt-6 rounded-2xl overflow-hidden shadow border bg-white"
        style={{ borderColor: "#eef1f5" }}
      >
        <div
          className="h-1.5"
          style={{ background: `linear-gradient(90deg, ${NAVY}, #4F46E5)` }}
        />
        <div className="p-5 md:p-6 flex flex-col md:flex-row md:items-center gap-4">
          <div className="flex-1">
            <h3 className="font-semibold text-lg" style={{ color: NAVY }}>
              Verify Material Usage
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              Review and confirm usage logs submitted by operators before they impact stock. 
              Keep counts accurate and audit-ready.
            </p>
          </div>
          <Link
            to={VERIFY_USAGE_PATH}
            className="btn"
            style={{ background: NAVY, color: "white" }}
          >
            Open Verification Inbox
          </Link>
        </div>
      </section>

      {/* Calendar */}
      <section
        className="mt-6 rounded-2xl bg-white shadow p-4 border"
        style={{ borderColor: "#eef1f5" }}
      >
        <div className="flex items-center gap-2">
          <h2 className="font-semibold" style={{ color: NAVY }}>Upcoming Supplies Calendar</h2>
          <span className="text-xs text-slate-600">Expected deliveries, POs, and supplier events</span>
          <Link to="/inventory/supply-orders/new" className="ml-auto btn btn-xs btn-outline">
            + New Purchase Order
          </Link>
        </div>

        <div className="mt-3">
          <div className="min-h-[560px]">
            <SupplyCalendarMini role="inventory_manager" />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-sky-500" /> Order Placed</span>
          <span className="inline-flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-green-500" /> Received</span>
          <span className="inline-flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-red-500" /> Cancelled</span>
          <span className="inline-flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-yellow-500" /> Expected Delivery</span>
        </div>
      </section>

      {matErr && <div className="mt-4 text-sm text-red-600">{matErr}</div>}
    </div>
  );
}

/* ================= UI bits ================ */
function KpiCard({ label, value, tone }) {
  const badge =
    tone === "red"
      ? "bg-red-100 text-red-800"
      : tone === "amber"
      ? "bg-amber-100 text-amber-800"
      : tone === "sky"
      ? "bg-sky-100 text-sky-800"
      : "bg-slate-100 text-slate-800";
  return (
    <div className="rounded-2xl bg-white shadow p-4 border" style={{ borderColor: "#eef1f5" }}>
      <div className="text-sm opacity-80">{label}</div>
      <div className={`mt-1 inline-flex items-center px-3 py-1 rounded-xl text-lg font-semibold ${badge}`}>
        {value}
      </div>
    </div>
  );
}

function ActionButton({ to, children, primary }) {
  return (
    <Link
      to={to}
      className={`inline-flex items-center justify-center rounded-lg border text-[14px] font-medium
                  hover:shadow transition h-10 px-3
                  ${primary ? "text-white" : "bg-white"}`}
      style={{ background: primary ? NAVY : "white", borderColor: "#e6eaf0" }}
    >
      {children}
    </Link>
  );
}
