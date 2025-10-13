// frontend/src/pages/inventory/widgets/StockCategoryCharts.jsx
import { useEffect, useMemo, useState, useCallback } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Cell,
  LabelList,
} from "recharts";
import { listRawMaterials } from "../../../services/api";
import { useSocket } from "../../../context/SocketContext";//Real-time socket to auto-refresh charts when inventory changes elsewhere.

/* ===== Brand & UI ===== */
const NAVY = "#0B2A6B";        // OK bars
const LOW_RED = "#DC2626";     // Low stock
const CRIT_RED = "#7F1D1D";    // Critical
const INK = "#0F172A";         // Text
const GRID = "#E5E7EB";        // Grid/axis
const CARD = "#F8FAFC";        // Card bg

// Same bar width everywhere
const BAR_SIZE = 20;

// When a category has more than this, split into two charts
const MAX_PER_CHART = 12;

// Helpers
const longest = (arr, key) =>
  arr.reduce((m, x) => Math.max(m, (x[key] || "").length), 0);

function splitIfLong(arr) {
  if (arr.length <= MAX_PER_CHART) return [arr];
  const mid = Math.ceil(arr.length / 2);
  return [arr.slice(0, mid), arr.slice(mid)];
}

export default function StockCategoryCharts() {
  const socket = useSocket(); 
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await listRawMaterials();
      const items = Array.isArray(res) ? res : res?.data || [];
      setMaterials(items);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message || "Failed to load materials");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!socket) return;
    const handler = () => load();
    socket.on("inventory:rawMaterialUpdated", handler);//When backend emits inventory:rawMaterialUpdated, re-load materials.
    return () => socket.off("inventory:rawMaterialUpdated", handler);
  }, [socket, load]);

  // 1) Group + severity + sort — HOOK (always called)
  const grouped = useMemo(() => {
    const g = {};
    for (const m of materials) {
      const cat = m.category || "Other";
      if (!g[cat]) g[cat] = [];
      const qty = Number(m.quantity ?? 0);
      const min = Number(m.reorderLevel ?? 0);
      const critPct = Number(m.criticalBelowPct ?? 0.5) || 0.5;
      const critCut = Math.max(1, Math.floor(min * critPct));
      const severity =
        min > 0 ? (qty <= critCut ? "critical" : qty < min ? "low" : "ok") : "ok";
      g[cat].push({
        id: m._id,
        name: m.name,
        quantity: qty,
        uom: m.uom,
        severity,
      });
    }
    for (const cat of Object.keys(g)) {
      g[cat].sort((a, b) => b.quantity - a.quantity);
    }
    return g;
  }, [materials]);

  // 2) Build render plan (split long categories) — HOOK (always called)
  const renderItems = useMemo(() => {
    const items = [];
    for (const cat of Object.keys(grouped)) {
      const chunks = splitIfLong(grouped[cat]);
      if (chunks.length === 1) {
        items.push({ title: cat, data: chunks[0] });
      } else {
        items.push({ title: `${cat} (1/2)`, data: chunks[0] });
        items.push({ title: `${cat} (2/2)`, data: chunks[1] });
      }
    }
    return items;
  }, [grouped]);

  /* ---- safe early returns AFTER all hooks ---- */
  if (loading) return <div className="mt-6">Loading stock charts…</div>;
  if (err) return <div className="alert alert-error my-4">{err}</div>;
  if (!materials.length) return <div className="mt-6 opacity-70">No raw materials yet.</div>;

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xl font-semibold" style={{ color: INK }}>Stock by Category</h2>
        <span className="text-xs opacity-70">
          Bars = on-hand quantity (tooltip shows UOM)
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {renderItems.map(({ title, data }, idx) => {
          // Vertical labels — dynamic height
          const axisHeight = Math.min(220, Math.max(96, longest(data, "name") * 6));
          const cardHeight = Math.min(520, 300 + Math.min(data.length, 10) * 14);

          return (
            <div key={`${title}-${idx}`} className="card shadow-md border" style={{ background: CARD }}>
              <div className="card-body">
                <h3 className="card-title" style={{ color: INK }}>{title}</h3>

                <div className="w-full" style={{ height: cardHeight }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data}
                      margin={{ top: 12, right: 18, bottom: axisHeight, left: 8 }}
                      barCategoryGap={18}
                      barGap={6}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
                      <XAxis
                        dataKey="name"
                        interval={0}
                        angle={-90}
                        textAnchor="end"
                        height={axisHeight}
                        tickLine={false}
                        axisLine={{ stroke: GRID }}
                        tick={{ fill: INK, fontSize: 13, opacity: 0.98 }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tickLine={false}
                        axisLine={{ stroke: GRID }}
                        tick={{ fill: INK, fontSize: 13, opacity: 0.98 }}
                      />
                      <Tooltip
                        contentStyle={{ borderRadius: 10, borderColor: GRID }}
                        labelStyle={{ color: INK, fontWeight: 600 }}
                        formatter={(val, key, { payload }) =>
                          key === "quantity"
                            ? [`${val} ${payload?.uom || ""}`.trim(), "Quantity"]
                            : [val, key]
                        }
                        labelFormatter={(label) => label}
                      />
                      <Legend
                        verticalAlign="top"
                        wrapperStyle={{ paddingBottom: 4 }}
                        formatter={(v) => <span style={{ color: INK, fontSize: 12 }}>{v}</span>}
                      />

                      <Bar
                        dataKey="quantity"
                        name="Quantity"
                        radius={[8, 8, 0, 0]}
                        barSize={BAR_SIZE}     // same bar width
                        maxBarSize={BAR_SIZE}
                      >
                        {data.map((d) => {
                          const fill =
                            d.severity === "critical" ? CRIT_RED :
                            d.severity === "low" ? LOW_RED :
                            NAVY;
                          return <Cell key={d.id} fill={fill} />;
                        })}
                        <LabelList
                          dataKey="quantity"
                          position="top"
                          style={{ fill: INK, fontSize: 11 }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-3 text-xs flex items-center gap-4">
                  <Dot color={CRIT_RED} /> Critical
                  <Dot color={LOW_RED} /> Low stock
                  <Dot color={NAVY} /> OK
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Dot({ color }) {
  return (
    <span
      style={{
        display: "inline-block",
        width: 12, height: 12,
        borderRadius: 999,
        background: color,
      }}
    />
  );
}
