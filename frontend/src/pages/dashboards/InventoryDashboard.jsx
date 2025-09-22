// src/pages/dashboards/InventoryDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listRawMaterials } from "../../services/api";
import NotificationBell from "../../components/NotificationBell";
import SupplyCalendarMini from "../../components/SupplyCalendarMini";

/* ===== Brand ===== */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const BORDER = "#E6EAF0";
const RISK_MULTIPLIER = 1.5;                 // At-risk = qty <= min * 1.5 (but > min)
const VERIFY_USAGE_PATH = "/inventory/usages"; // <-- adjust if your route differs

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
    let total = 0, critical = 0, low = 0, risk = 0;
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
    <div className="min-h-screen w-full" style={{ background: CLOUD }}>
      {/* Top bar area */}
      <div
        className="w-full"
        style={{
          background:
            "linear-gradient(180deg, rgba(11,42,107,0.06) 0%, rgba(11,42,107,0.00) 100%)",
        }}
      >
        <div className="mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h1
                className="font-extrabold tracking-tight"
                style={{ color: NAVY, fontSize: "clamp(22px,2.6vw,34px)" }}
              >
                Inventory Overview
              </h1>
              <p className="text-slate-600 text-sm">
                Your daily control center for stock health and supplier activity.
              </p>
            </div>

            {/* Bell only (header buttons removed) */}
            <div className="flex flex-wrap items-center gap-3">
              <NotificationBell />
            </div>
          </div>

          {/* KPI row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">
            <KpiCard label="Total Materials" value={matLoading ? "…" : kpis.total} />
            <KpiCard label="Critical (0 qty)" value={kpis.critical} tone="red" />
            <KpiCard label="Low (≤ Min)" value={kpis.low} tone="amber" />
            <KpiCard label="At-risk (≤ 1.5× Min)" value={kpis.risk} tone="sky" />
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 pb-10">
        {/* Quick Actions — tiles; outlined navy buttons; colorful emoji icons */}
        <section
          className="mt-4 rounded-2xl shadow-sm p-4 md:p-5 border bg-white"
          style={{ borderColor: BORDER }}
        >
          <div className="flex items-center gap-2 mb-4">
            <h2 className="font-semibold" style={{ color: NAVY }}>
              Quick Actions
            </h2>
            <span className="text-xs text-slate-500">Add or manage inventory fast</span>
            {!matLoading && (
              <span className="ml-auto text-xs text-slate-500">
                {kpis.critical + kpis.low + kpis.risk} items need attention
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <TileCard
              to="/inventory/raw-materials/new"
              title="+ New Material"
              desc="Create a new raw material with units, min levels, and suppliers."
              icon="🧑‍🔧"
            />
            <TileCard
              to="/inventory/raw-materials"
              title="Manage Materials"
              desc="Add, edit, and organize all raw materials."
              icon="📋"
            />
            <TileCard
              to="/inventory/products/new"
              title="+ New Product"
              desc="Add a new finished product you manufacture."
              icon="📦"
            />
            <TileCard
              to="/inventory/products"
              title="Manage Products"
              desc="Browse and maintain your product catalog."
              icon="🗂️"
            />
            <TileCard
              to="/inventory/suppliers"
              title="Suppliers"
              desc="View and manage your supplier partners."
              icon="🚚"
            />
            <TileCard
              to="/inventory/supply-orders"
              title="Manage Supply Order"
              desc="Raise a PO to replenish raw materials."
              icon="🧾"
            />
            <TileCard
              to="/inventory/charts"
              title="Stock Charts"
              desc="Visualize stock levels and category trends."
              icon="📊"
            />
            <TileCard
              to="/inventory/reports/supply-monthly"
              title="Reports & Insights"
              desc="Export monthly supply reports and insights."
              icon="📑"
            />
          </div>
        </section>

        {/* Verify Material Usage */}
        <section
          className="mt-6 rounded-2xl overflow-hidden shadow-sm border bg-white"
          style={{ borderColor: BORDER }}
        >
          <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${NAVY}, #4F46E5)` }} />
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
              className="inline-flex items-center justify-center h-10 rounded-lg px-4 font-medium hover:shadow"
              style={{ background: NAVY, color: "#fff" }}
            >
              Open Verification Inbox
            </Link>
          </div>
        </section>

        {/* Calendar */}
        <section
          className="mt-6 rounded-2xl shadow-sm p-4 md:p-5 border bg-white"
          style={{ borderColor: BORDER }}
        >
          <div className="flex items-center gap-2">
            <h2 className="font-semibold" style={{ color: NAVY }}>
              Upcoming Supplies Calendar
            </h2>
            <span className="text-xs text-slate-600">
              Expected deliveries, POs, and supplier events
            </span>
            <Link
              to="/inventory/supply-orders/new"
              className="ml-auto inline-flex items-center h-8 rounded-lg border px-3 text-xs font-medium hover:shadow"
              style={{ borderColor: BORDER, color: NAVY, background: "#fff" }}
            >
              + New Purchase Order
            </Link>
          </div>

          <div className="mt-4">
            <div className="min-h-[560px] rounded-xl overflow-hidden bg-white">
              <SupplyCalendarMini role="inventory_manager" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600">
            <LegendDot label="Order Placed" className="bg-sky-500" />
            <LegendDot label="Received" className="bg-green-500" />
            <LegendDot label="Cancelled" className="bg-red-500" />
            <LegendDot label="Expected Delivery" className="bg-yellow-500" />
          </div>
        </section>

        {matErr && <div className="mt-4 text-sm text-red-600">{matErr}</div>}
      </div>
    </div>
  );
}

/* ============== UI bits ============== */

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
    <div className="rounded-2xl bg-white shadow-sm p-4 border" style={{ borderColor: BORDER }}>
      <div className="text-xs md:text-sm text-slate-600">{label}</div>
      <div className={`mt-2 inline-flex items-center px-3 py-1.5 rounded-xl text-lg font-semibold ${badge}`}>
        {value}
      </div>
    </div>
  );
}

/* Dashboard-style tile */
function TileCard({ to, title, desc, icon }) {
  return (
    <div
      className="relative rounded-2xl border bg-white shadow-sm p-5 flex flex-col"
      /* Navy outline on the card itself */
      style={{ borderColor: NAVY }}
    >
      {/* Chevron */}
      <Link to={to} className="absolute right-4 top-4 opacity-50 hover:opacity-80">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path d="M9 18l6-6-6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>

      {/* Icon — colorful emoji */}
      <div
        className="h-10 w-10 rounded-xl flex items-center justify-center mb-3 text-[18px]"
        style={{ background: CLOUD }}
        aria-hidden
      >
        <span role="img">{icon}</span>
      </div>

      <div className="text-[17px] font-semibold" style={{ color: NAVY }}>{title}</div>
      <div className="text-slate-600 text-sm mt-1 flex-1">{desc}</div>

      {/* OUTLINED navy button (no fill) */}
      <Link
        to={to}
        className="mt-4 inline-flex items-center justify-center h-10 rounded-full px-5 font-medium"
        style={{
          background: "#fff",
          color: NAVY,
          border: `1px solid ${NAVY}`,
        }}
      >
        Open
      </Link>
    </div>
  );
}

/* Small legend dot */
function LegendDot({ label, className }) {
  return (
    <span className="inline-flex items-center gap-2">
      <i className={`h-2.5 w-2.5 rounded-full ${className}`} />
      {label}
    </span>
  );
}
