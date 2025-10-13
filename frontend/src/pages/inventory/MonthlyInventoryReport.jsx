// frontend/src/pages/inventory/MonthlyInventoryReport.jsx
//Bring in React hooks for state, side-effects, and memoized calculations.
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { fetchInventoryMonthly } from "../../services/api";//Your API call that fetches the monthly report JSON from the backend.
import { exportInventoryMonthlyPDF } from "../../reports/inventoryMonthlyPdf";//Function that turns the loaded report into a nicely formatted PDF.

import {
  ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";//Recharts components for drawing the “Alerts by Category” bar chart.

//Re-usable colors for consistent styling.
const NAVY = "#0B2A6B";
const SLATE = "#64748B";
//Pulls ?month=YYYY-MM (or other params) from the current URL.
function useQuery() {
  const { search } = useLocation();
  return new URLSearchParams(search);
}//uery to read params, navigate to push/replace URL, loc to know current path & search.

export default function MonthlyInventoryReport() {
  const query = useQuery();
  const navigate = useNavigate();
  const loc = useLocation();
  //query to read params, navigate to push/replace URL, loc to know current path & search.

  const [month, setMonth] = useState(() => {
    const q = query.get("month");
    if (q && /^\d{4}-\d{2}$/.test(q)) return q;
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${d.getFullYear()}-${m}`;
  });
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [err, setErr] = useState("");
  const [report, setReport] = useState(null);

  // local filter for materials table
  const [matQuery, setMatQuery] = useState("");

  // keep URL in sync with month
  useEffect(() => {
    const s = new URLSearchParams(loc.search || "");
    s.set("month", month);
    navigate({ pathname: loc.pathname, search: s.toString() }, { replace: true });
  }, [month, loc.pathname, loc.search, navigate]);

  // load report//on mount whenever month changes
  useEffect(() => {
    (async () => {
      setLoading(true);
      setErr("");
      try {
        const { data } = await fetchInventoryMonthly(month); // expects { ok, data }
        setReport(data);
      } catch (e) {
        setErr(e?.response?.data?.message || e.message || "Failed to load monthly report");
      } finally {
        setLoading(false);
      }
    })();
  }, [month]);

  //If a report is loaded, pass it to your PDF builder.

//Show a spinner state and catch errors.
  async function onDownload() {
    if (!report) return;
    try {
      setDownloading(true);
      await exportInventoryMonthlyPDF(report, {
        companyName: "Sahitha Printers",
        companyLine2: "No. 175, High Level Road, Pannipitiya   +94 11 284 1251",
      });
    } catch (e) {
      alert(e?.message || "Failed to generate monthly PDF");
    } finally {
      setDownloading(false);
    }
  }
//Data for the Recharts bar chart
  const barData = useMemo(
    () =>
      Object.entries(report?.alertsByCategory || {}).map(([k, v]) => ({
        category: k,
        count: v,
      })),
    [report]
  );

  const filteredMaterials = useMemo(() => {
    const q = matQuery.trim().toLowerCase();
    const rows = report?.materialsSnapshot || [];
    if (!q) return rows;
    return rows.filter((m) =>
      [m.materialId, m.name, m.category, m.uom].some((x) =>
        String(x || "").toLowerCase().includes(q)
      )
    );
  }, [report, matQuery]);

  return (
    <div className="mx-auto max-w-7xl w-full px-3 sm:px-6 lg:px-8 py-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3">
        <div>
          <h1
            className="font-extrabold tracking-tight text-[clamp(20px,2.4vw,30px)]"
            style={{ color: NAVY }}
          >
            Monthly Inventory Report
          </h1>
          <p className="opacity-70 text-sm">
            Interactive view of the metrics included in the PDF summary.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="join">
            <input
              type="month"
              className="input input-sm input-bordered join-item"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              title="Choose report month"
            />
            <button
              className="btn btn-sm join-item"
              style={{ background: NAVY, color: "white" }}
              onClick={onDownload}
              disabled={downloading || loading || !report}
              title="Download Monthly Inventory Summary (PDF)"
            >
              {downloading ? "Preparing…" : "Download PDF"}
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="mt-6">Loading report…</div>
      ) : err ? (
        <div className="mt-6 text-red-600">{err}</div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4">
            <KpiCard icon="📦" label="Total SKUs" value={report?.kpis?.totalSkus ?? "—"} />
            <KpiCard icon="⚠️" label="Alerts Opened" value={report?.kpis?.alertsOpened ?? "—"} />
            <KpiCard icon="✅" label="Alerts Resolved" value={report?.kpis?.alertsResolved ?? "—"} />
          </div>

          {/* Alerts by Category (smaller) */}
          <SectionCard title="Alerts by Category">
            <div className="h-56"> {/* <= smaller height */}
              <ResponsiveContainer>
                <BarChart
                  data={barData}
                  margin={{ top: 4, right: 12, bottom: 16, left: 0 }}
                  barCategoryGap="28%"   // tighter bars
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="category"
                    height={32}
                    tick={{ fontSize: 12, fill: "#334155" }}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#334155" }} />
                  <Tooltip formatter={(v) => [v, "Count"]} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="count" name="Count" fill={NAVY} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SectionCard>

          {/* Category Snapshot */}
          <SectionCard title="Category Snapshot">
            <div className="overflow-x-auto">
              <table className="table table-sm table-zebra">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>SKUs</th>
                    <th>Total Qty</th>
                    <th>Below Min</th>
                    <th>Critical</th>
                    <th>% Below</th>
                  </tr>
                </thead>
                <tbody>
                  {(report?.categorySummary || []).map((r, idx) => (
                    <tr key={idx}>
                      <td>{r.category}</td>
                      <td>{r.skus}</td>
                      <td>{r.totalQty}</td>
                      <td>{r.below}</td>
                      <td>{r.critical}</td>
                      <td>{r.percentBelow != null ? `${r.percentBelow}%` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          {/* Current Raw Material Quantities */}
          <SectionCard title="Current Raw Material Quantities">
            <div className="flex flex-wrap items-center gap-3 mb-2">
              <input
                type="text"
                className="input input-sm input-bordered max-w-xs"
                placeholder="Filter by ID, name, category, UOM…"
                value={matQuery}
                onChange={(e) => setMatQuery(e.target.value)}
              />
              <span className="text-xs text-slate-500">
                {filteredMaterials.length} / {report?.materialsSnapshot?.length || 0} shown
              </span>
            </div>
            <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
              <table className="table table-sm">
                <thead className="sticky top-0 bg-white z-10">
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Category</th>
                    <th>UOM</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Reorder</th>
                    <th>Severity</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMaterials.map((m, i) => (
                    <tr key={i}>
                      <td>{m.materialId}</td>
                      <td>{m.name}</td>
                      <td>{m.category}</td>
                      <td>{m.uom}</td>
                      <td className="text-right">{m.quantity}</td>
                      <td className="text-right">{m.reorderLevel}</td>
                      <td>
                        <span
                          className={`badge ${
                            m.severity === "critical"
                              ? "badge-error"
                              : m.severity === "low"
                              ? "badge-warning"
                              : "badge-success"
                          }`}
                        >
                          {String(m.severity || "").toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredMaterials.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center opacity-70">
                        No materials match your filter
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </SectionCard>//Search box filters the snapshot rows.Sticky header; scrollable body.Severity shown as colored badges (critical/red, low/amber, ok/green).

          {/* Risk & Predictions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
            <SimpleTable
              title="Top At-Risk Items"
              head={[
                "ID",
                "Name",
                "Category",
                "UOM",
                "Qty",
                "Reorder",
                "Severity",
                "Days cover",
                "Suggested Order",
              ]}
              rows={(report?.topAtRisk || []).map((r) => [
                r.materialId,
                r.name,
                r.category,
                r.uom,
                r.quantity,
                r.reorderLevel,
                String(r.severity || "").toUpperCase(),
                r.daysOfCover ?? "—",
                r.reorderQty ?? 0,
              ])}
              accent="#EA580C"
            />
            <SimpleTable
              title="Predicted Stockouts (Next 7 Days)"
              head={["ID", "Name", "UOM", "Qty", "Days cover", "Suggested Reorder"]}
              rows={(report?.predictedStockouts || []).map((r) => [
                r.materialId,
                r.name,
                r.uom,
                r.quantity,
                r.daysOfCover ?? "—",
                r.reorderQty ?? 0,
              ])}
              accent="#10B981"
            />
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- small UI helpers ---------- */
//A consistent white card with a title and content area.
function SectionCard({ title, children }) {
  return (
    <section
      className="rounded-2xl bg-white shadow p-4 border mt-4"
      style={{ borderColor: "#eef1f5" }}
    >
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-semibold" style={{ color: NAVY }}>
          {title}
        </h3>
      </div>
      {children}
    </section>
  );
}
//A small card showing one metric; has an emoji icon, label, and value.
function KpiCard({ label, value, icon }) {
  return (
    <div
      className="rounded-2xl bg-white shadow p-4 border flex items-center gap-3"
      style={{ borderColor: "#eef1f5" }}
    >
      <div className="text-xl" aria-hidden="true">{icon}</div>
      <div>
        <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
        <div className="mt-0.5 inline-flex items-center px-2.5 py-1 rounded-lg text-lg font-semibold bg-slate-100 text-slate-800">
          {value}
        </div>
      </div>
    </div>
  );
}

//Generic table with a colored header row.Accepts columns (head) and row arrays (rows), so you can reuse it.
function SimpleTable({ title, head, rows, accent = SLATE }) {
  return (
    <section
      className="rounded-2xl bg-white shadow p-4 border"
      style={{ borderColor: "#eef1f5" }}
    >
      <h3 className="font-semibold mb-2" style={{ color: NAVY }}>
        {title}
      </h3>
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr style={{ background: `${accent}20` }}>
              {head.map((h, i) => (
                <th key={i}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)
            ) : (
              <tr>
                <td colSpan={head.length} className="text-center opacity-70">
                  No data
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
