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
} from "recharts";
import { listRawMaterials } from "../../../services/api";
import { useSocket } from "../../../context/SocketContext";

/**
 * One bar chart per category: X = material name, Y = quantity.
 * Re-fetches when the server emits "inventory:rawMaterialUpdated".
 */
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
      // backend returns { ok, data: [...] }
      const items = Array.isArray(res) ? res : res?.data || [];
      setMaterials(items);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message || "Failed to load materials");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Live updates via socket
  useEffect(() => {
    if (!socket) return;
    const handler = () => load();
    socket.on("inventory:rawMaterialUpdated", handler);
    return () => socket.off("inventory:rawMaterialUpdated", handler);
  }, [socket, load]);

  // Group by category
  const groups = useMemo(() => {
    const g = {};
    for (const m of materials) {
      const cat = m.category || "Other";
      if (!g[cat]) g[cat] = [];
      g[cat].push({
        name: m.name,
        quantity: Number(m.quantity ?? 0),
        reorderLevel: Number(m.reorderLevel ?? 0),
        uom: m.uom,
        severity: m.severity || (
          (m.reorderLevel ?? 0) > 0
            ? (m.quantity <= Math.max(1, Math.floor((m.reorderLevel ?? 0) * (m.criticalBelowPct ?? 0.5))) ? "critical"
              : (m.quantity < (m.reorderLevel ?? 0) ? "low" : "ok"))
            : "ok"
        ),
      });
    }
    Object.values(g).forEach(arr => arr.sort((a,b)=>b.quantity-a.quantity));
    return g;
  }, [materials]);

  if (loading) return <div className="mt-6">Loading stock charts…</div>;
  if (err) return <div className="alert alert-error my-4">{err}</div>;
  if (!materials.length) return <div className="mt-6 opacity-70">No raw materials yet.</div>;

  const categories = Object.keys(groups);

  return (
    <div className="mt-8">
      <h2 className="text-xl font-semibold mb-3">Stock by Category</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {categories.map((cat) => {
          const data = groups[cat];
          return (
            <div key={cat} className="card bg-base-100 shadow-md">
              <div className="card-body">
                <h3 className="card-title">{cat}</h3>
                <p className="text-sm opacity-70">
                  Bar height = current on-hand quantity (tooltip shows UOM).
                </p>

                <div className="w-full h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 12, right: 16, bottom: 40, left: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" interval={0} angle={-25} textAnchor="end" height={50} />
                      <YAxis allowDecimals={false} />
                      <Tooltip
                        formatter={(value, key, item) =>
                          key === "quantity"
                            ? [`${value} ${item?.payload?.uom || ""}`.trim(), "Quantity"]
                            : [value, key]
                        }
                      />
                      <Legend />
                      <Bar dataKey="quantity" name="Quantity">
                        {data.map((d, i) => {
                          const fill =
                            d.severity === "critical" ? "#ef4444" :
                            d.severity === "low" ? "#f59e0b" : "#10b981";
                          return <Cell key={`cell-${i}`} fill={fill} />;
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-2 text-xs opacity-70">
                  <span className="mr-3">🟥 Critical</span>
                  <span className="mr-3">🟧 Below min</span>
                  <span>🟩 OK</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
