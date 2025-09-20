// frontend/src/pages/inventory/InventoryDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  listStockAlerts,
  fetchInventoryMonthly,
  snoozeAlert,
  resolveAlert,
} from "../../services/api";
import { exportInventoryMonthlyPDF } from "../../reports/inventoryMonthlyPdf";
import NotificationBell from "../../components/NotificationBell";
import dayjs from "dayjs";
import StockCategoryCharts from "../inventory/widgets/StockCategoryCharts";
import SupplyCalendarMini from "../../components/SupplyCalendarMini";

const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";

export default function InventoryDashboard() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const [monthLoading, setMonthLoading] = useState(false);

  // NEW: analytics tab (charts | calendar)
  const [tab, setTab] = useState("charts");

  async function loadAlerts() {
    setLoading(true);
    setErr("");
    try {
      const res = await listStockAlerts({ status: "open" });
      const arr = res?.data || res?.items || res || [];
      setAlerts(Array.isArray(arr) ? arr : []);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message || "Failed to load alerts");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { loadAlerts(); }, []);

  async function onExportMonthlyPdf() {
    try {
      setMonthLoading(true);
      const { data: report } = await fetchInventoryMonthly(month);
      await exportInventoryMonthlyPDF(report, {
        companyName: "Sahitha Printers",
        companyLine2: "No. 123, Main Street, Maharagama, Sri Lanka • +94 77 000 0000",
      });
    } catch (e) {
      alert(e?.message || "Failed to generate monthly PDF");
    } finally {
      setMonthLoading(false);
    }
  }

  /* ------- derived state ------- */
  const stats = useMemo(() => {
    const total = alerts.length;
    const critical = alerts.filter(a => a.severity === "critical").length;
    const low = alerts.filter(a => a.severity === "low").length;
    const risk = alerts.filter(a => a.severity === "at-risk").length;
    return { total, critical, low, risk };
  }, [alerts]);

  const urgent = useMemo(() =>
    alerts.find(a => a.severity === "critical") ||
    alerts.find(a => a.severity === "low") ||
    alerts.find(a => a.severity === "at-risk") || null,
  [alerts]);

  const suggestQty = (a) => {
    const min = Number(a?.minLevel || 0);
    const cur = Number(a?.currentQty || 0);
    return Math.max(min * 2 - cur, min || 1);
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-3 sm:px-4 lg:px-6 py-6" style={{ background: CLOUD }}>
      {/* Top bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="font-bold text-[clamp(20px,2.6vw,32px)]" style={{ color: NAVY }}>
            Inventory Manager
          </h1>
          <p className="opacity-70 text-sm">Fast actions & clear visibility of stock health</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <input
              type="month"
              className="input input-sm input-bordered"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              title="Report month"
            />
            <button
              className="btn btn-sm btn-outline"
              onClick={onExportMonthlyPdf}
              disabled={monthLoading}
              title="Export Monthly Inventory Summary"
            >
              {monthLoading ? "Generating…" : "Export"}
            </button>
          </div>
          <NotificationBell />
          <Link className="btn btn-sm" to="/inventory/reports/supply-monthly">Reports</Link>
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
        <KpiCard label="Open Alerts" value={stats.total} />
        <KpiCard label="Critical" value={stats.critical} tone="red" />
        <KpiCard label="Low" value={stats.low} tone="amber" />
        <KpiCard label="At-risk" value={stats.risk} tone="sky" />
      </div>

      {/* Alerts & Quick actions - aligned row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mt-6">
        {/* Alerts queue (2/3 width) */}
        <div className="xl:col-span-2 rounded-2xl bg-white shadow p-4 border" style={{ borderColor: "#eef1f5" }}>
          <div className="flex items-center gap-3">
            <h2 className="font-semibold" style={{ color: NAVY }}>Low-stock Alerts</h2>
            <span className="px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-800">{stats.total} open</span>
            <button className="btn btn-xs ml-auto" onClick={loadAlerts}>Refresh</button>
            <Link className="btn btn-xs btn-outline" to="/inventory/raw-materials">Review materials</Link>
            {urgent && (
              <Link
                className="btn btn-xs text-white"
                style={{ background: NAVY }}
                to={`/inventory/supply-orders/new?material=${urgent.material}&qty=${Math.round(suggestQty(urgent))}&alert=${urgent._id}`}
              >
                Place order now
              </Link>
            )}
          </div>

          {err && <div className="alert alert-error mt-3">{err}</div>}
          {loading ? (
            <div className="p-4 text-sm">Loading…</div>
          ) : alerts.length === 0 ? (
            <div className="p-4 text-sm text-emerald-700 bg-emerald-50 mt-3 rounded-xl">
              All good — no open alerts.
            </div>
          ) : (
            <ul className="mt-3 space-y-2 max-h-[420px] overflow-auto pr-1">
              {alerts.map((a) => (
                <AlertRow key={a._id} a={a} onSnooze={() => snoozeAlert(a._id, 120).then(loadAlerts)} onResolve={() => resolveAlert(a._id).then(loadAlerts)} />
              ))}
            </ul>
          )}
        </div>

        {/* Quick actions (1/3 width) */}
        <div className="rounded-2xl bg-white shadow p-4 border" style={{ borderColor: "#eef1f5" }}>
          <h2 className="font-semibold mb-3" style={{ color: NAVY }}>Quick actions</h2>
          <div className="grid grid-cols-2 gap-3">
            <ActionBtn to="/inventory/raw-materials/new" label="+ Raw Material" primary />
            <ActionBtn to="/inventory/raw-materials" label="View Materials" />
            <ActionBtn to="/inventory/suppliers" label="Suppliers" />
            <ActionBtn to="/inventory/products/new" label="+ Product" primary />
            <ActionBtn to="/inventory/products" label="Products" />
            <ActionBtn to="/inventory/supply-orders" label="Supply Orders" />
          </div>
        </div>
      </div>

      {/* Analytics: full-width tabs (keeps charts perfectly aligned) */}
      <div className="rounded-2xl bg-white shadow p-4 border mt-6" style={{ borderColor: "#eef1f5" }}>
        <div className="flex items-center gap-2 border-b pb-2">
          <button
            onClick={() => setTab("charts")}
            className={`px-3 py-1.5 rounded-t-lg ${tab === "charts" ? "text-white" : "text-gray-700 hover:bg-gray-50"}`}
            style={{ background: tab === "charts" ? NAVY : "transparent" }}
          >
            Charts
          </button>
          <button
            onClick={() => setTab("calendar")}
            className={`px-3 py-1.5 rounded-t-lg ${tab === "calendar" ? "text-white" : "text-gray-700 hover:bg-gray-50"}`}
            style={{ background: tab === "calendar" ? NAVY : "transparent" }}
          >
            Calendar
          </button>
        </div>

        {/* Content area with consistent height to avoid jumps */}
        <div className="mt-4">
          {tab === "charts" ? (
            <div className="min-h-[360px]">
              <StockCategoryCharts />
            </div>
          ) : (
            <div className="min-h-[360px]">
              <SupplyCalendarMini role="inventory_manager" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ===== UI bits ===== */
function KpiCard({ label, value, tone }) {
  const badge =
    tone === "red" ? "bg-red-100 text-red-800" :
    tone === "amber" ? "bg-amber-100 text-amber-800" :
    tone === "sky" ? "bg-sky-100 text-sky-800" :
    "bg-slate-100 text-slate-800";

  return (
    <div className="rounded-2xl bg-white shadow p-4 border" style={{ borderColor: "#eef1f5" }}>
      <div className="text-sm opacity-80">{label}</div>
      <div className={`mt-1 inline-flex items-center px-3 py-1 rounded-xl text-lg font-semibold ${badge}`}>
        {value}
      </div>
    </div>
  );
}

function ActionBtn({ to, label, primary }) {
  return (
    <Link
      to={to}
      className={`rounded-xl text-center px-3 py-2 border hover:shadow transition ${primary ? "text-white" : ""}`}
      style={{ background: primary ? NAVY : "white", borderColor: primary ? "transparent" : "#eef1f5" }}
    >
      {label}
    </Link>
  );
}

function AlertRow({ a, onSnooze, onResolve }) {
  const name = a.materialName || a.material?.name || "material";
  const qty = a.currentQty ?? a.material?.quantity ?? "-";
  const rl = a.minLevel ?? a.material?.reorderLevel ?? "-";
  const suggest = Math.max(1, Math.round(Math.max(Number(a.minLevel || 0) * 2 - Number(a.currentQty || 0), Number(a.minLevel || 1))));
  const tone =
    a.severity === "critical"
      ? { row: "border-red-200 bg-red-50", dot: "bg-red-600", chip: "bg-red-100 text-red-800 border-red-200" }
      : a.severity === "low"
      ? { row: "border-amber-200 bg-amber-50", dot: "bg-amber-500", chip: "bg-amber-100 text-amber-800 border-amber-200" }
      : { row: "border-sky-200 bg-sky-50", dot: "bg-sky-500", chip: "bg-sky-100 text-sky-800 border-sky-200" };

  return (
    <li className={`border rounded-xl p-3 ${tone.row}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`inline-block h-2 w-2 rounded-full ${tone.dot}`} />
            <div className="font-medium truncate" style={{ color: NAVY }}>{name}</div>
            <span className={`text-xs rounded-full px-2 py-0.5 border ${tone.chip}`}>{a.severity}</span>
          </div>
          <div className="text-sm mt-0.5">
            Qty <b>{qty}</b> • Min <b>{rl}</b> • <span className="opacity-70">{dayjs(a.updatedAt).fromNow()}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            to={`/inventory/supply-orders/new?material=${a.material}&qty=${suggest}&alert=${a._id}`}
            className="px-3 py-1.5 rounded-xl text-white"
            style={{ background: NAVY }}
            title="Create supply order (prefilled)"
          >
            Place order
          </Link>
          <button className="px-3 py-1.5 rounded-xl bg-gray-200" onClick={onSnooze}>Snooze 2h</button>
          <button className="px-3 py-1.5 rounded-xl bg-green-600 text-white" onClick={onResolve}>Resolve</button>
        </div>
      </div>
    </li>
  );
}
