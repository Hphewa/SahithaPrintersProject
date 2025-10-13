// frontend/src/pages/supplier/SupplierDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import SupplyCalendarMini from "../../components/SupplyCalendarMini";
import { listMySupplyOrders, listMySupplierMaterials, listSupplyCalendar } from "../../services/api";

/* Theme */
const NAVY = "#0B2A6B";
const BG = "#F3F5F8";
const BORDER = "#E9EDF1";

/* Small icons */
const IconBox = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <rect x="3" y="3" width="7" height="7" rx="2" fill="currentColor" opacity="0.85" />
    <rect x="14" y="3" width="7" height="7" rx="2" fill="currentColor" opacity="0.55" />
    <rect x="3" y="14" width="7" height="7" rx="2" fill="currentColor" opacity="0.55" />
    <rect x="14" y="14" width="7" height="7" rx="2" fill="currentColor" opacity="0.85" />
  </svg>
);
const IconList = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <rect x="3" y="5" width="18" height="2" rx="1" fill="currentColor" />
    <rect x="3" y="11" width="14" height="2" rx="1" fill="currentColor" opacity="0.7" />
    <rect x="3" y="17" width="10" height="2" rx="1" fill="currentColor" opacity="0.45" />
  </svg>
);
const IconCalendar = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
    <path d="M7 2v3M17 2v3M3 9h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <rect x="3" y="5" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="2" />
  </svg>
);

/* Atoms */
function StatCard({ title, value, hint, Icon }) {
  return (
    <div className="rounded-2xl border bg-white p-4 hover:shadow-sm transition" style={{ borderColor: BORDER }}>
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 grid place-items-center rounded-xl" style={{ background: "#EEF3FF", color: NAVY }}>
          <Icon />
        </div>
        <div className="min-w-0">
          <div className="text-xs text-gray-500">{title}</div>
          <div className="text-2xl font-semibold leading-tight">{value}</div>
          {hint ? <div className="text-[11px] text-gray-500 mt-0.5">{hint}</div> : null}
        </div>
      </div>
    </div>
  );
}
const LegendDot = ({ color, label }) => (
  <div className="flex items-center gap-2">
    <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
    <span className="text-xs text-gray-600">{label}</span>
  </div>
);

/* Helpers */
const norm = (s) => String(s || "").toLowerCase();
function startOfWeek(d = new Date()) {
  const x = new Date(d);
  const day = x.getDay();
  const diff = (day + 6) % 7;
  x.setDate(x.getDate() - diff);
  x.setHours(0, 0, 0, 0);
  return x;
}
function endOfWeek(d = new Date()) {
  const s = startOfWeek(d);
  const e = new Date(s);
  e.setDate(s.getDate() + 6);
  e.setHours(23, 59, 59, 999);
  return e;
}
function pickMaterialId(o) {
  return (
    o?.rawMaterial?._id ||
    o?.rawMaterialId ||
    o?.material?._id ||
    o?.materialId ||
    o?.item?.rawMaterialId ||
    o?.item?.materialId ||
    null
  );
}
function pickMaterialName(o, byId) {
  const id = pickMaterialId(o);
  return (
    byId[id]?.name ||
    o?.rawMaterial?.name ||
    o?.material?.name ||
    o?.item?.rawMaterialName ||
    o?.item?.materialName ||
    "Material"
  );
}

/* ======================================================= */
export default function SupplierDashboard() {
  const [stats, setStats] = useState({ activeOrders: null, deliveriesThisWeek: null, materials: null });
  const [loading, setLoading] = useState(true);

  const [materials, setMaterials] = useState([]); // [{_id, name}]
  const [orders, setOrders] = useState([]);

  const range = useMemo(() => {
    const s = startOfWeek(new Date());
    const e = endOfWeek(new Date());
    return { s, e, startISO: s.toISOString(), endISO: e.toISOString() };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);

        let mats = [];
        try {
          const res = await listMySupplierMaterials();
          mats = (Array.isArray(res) ? res : []).map((x) => ({
            _id: x?.rawMaterial?._id || x?.material?._id || x?.rawMaterialId || x?.materialId || x?._id || x?.id,
            name: x?.rawMaterial?.name || x?.material?.name || x?.name || x?.title || "Material",
          }));
        } catch {
          mats = [];
        }

        let myOrders = [];
        try {
          const res = await listMySupplyOrders({ page: 1, limit: 500 });
          myOrders = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        } catch {
          myOrders = [];
        }

        let deliveriesThisWeek = 0;
        try {
          const ev = await listSupplyCalendar({ role: "supplier", start: range.startISO, end: range.endISO });
          deliveriesThisWeek = Array.isArray(ev) ? ev.length : 0;
        } catch {
          deliveriesThisWeek = 0;
        }

        const activeOrders = myOrders.filter((o) => {
          const s = norm(o?.status);
          return s !== "received" && s !== "cancelled" && s !== "canceled";
        }).length;

        if (!cancelled) {
          setMaterials(mats);
          setOrders(myOrders);
          setStats({ activeOrders, deliveriesThisWeek, materials: mats.length });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [range.startISO, range.endISO]);

  /* Build: Material -> Order Count */
  const materialIndex = useMemo(() => {
    const map = {};
    materials.forEach((m) => (map[m._id] = m));
    return map;
  }, [materials]);

  const rows = useMemo(() => {
    const counts = {};
    for (const o of orders) {
      const id = pickMaterialId(o);
      if (!id) continue;
      counts[id] = (counts[id] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([id, cnt]) => ({ id, name: materialIndex[id]?.name || "Material", count: cnt }))
      .sort((a, b) => b.count - a.count);
  }, [orders, materialIndex]);

  return (
    <div className="min-h-screen supplier-scope" style={{ backgroundColor: BG }}>
      <style>{`
        .supplier-scope .btn-primary{
          background: ${NAVY} !important;
          border-color: ${NAVY} !important;
          color: #fff !important;
        }
      `}</style>

      {/* Header */}
      <header className="w-full" style={{ background: `linear-gradient(90deg, ${NAVY} 0%, #103a86 100%)`, color: "#fff" }}>
        <div className="mx-auto px-5 py-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between" style={{ width: "98vw", maxWidth: 1200 }}>
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Supplier Dashboard</h1>
            <p className="opacity-90 mt-1 text-sm md:text-base">Track orders from Sahitha Printers and see upcoming deliveries at a glance.</p>
          </div>
          <div className="shrink-0">
            <Link
              to="/supplier/supply-orders"
              className="rounded-xl px-5 py-2 text-sm font-semibold inline-flex items-center justify-center"
              style={{ background: NAVY, border: `1px solid ${NAVY}`, color: "#fff", minWidth: 140, boxShadow: "0 2px 0 rgba(0,0,0,0.08)" }}
            >
              📜 My Orders
            </Link>
          </div>
        </div>
      </header>

      {/* Body */}
      <main className="mx-auto px-5 py-6" style={{ width: "98vw", maxWidth: 1200 }}>
        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard title="Active orders" value={loading || stats.activeOrders == null ? "…" : String(stats.activeOrders)} hint="Orders in progress" Icon={IconList} />
          <StatCard title="Deliveries this week" value={loading || stats.deliveriesThisWeek == null ? "…" : String(stats.deliveriesThisWeek)} hint="Mon–Sun" Icon={IconCalendar} />
          <StatCard title="Materials" value={loading || stats.materials == null ? "…" : String(stats.materials)} hint="Items you supply" Icon={IconBox} />
        </div>

        {/* Layout: BIG calendar (¾) + SMALL table (¼ with max 420px) */}
        <section className="mt-6 grid grid-cols-4 gap-6 items-start">
          {/* Calendar – wider now */}
          <div className="col-span-4 md:col-span-3">
            <div className="rounded-2xl border bg-white" style={{ borderColor: BORDER }}>
              <div className="px-5 pt-5 pb-2">
                <h2 className="text-lg font-semibold">📅 Raw Material Calendar</h2>

                {/* ✅ Single, small legend here */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs mt-2">
                  <LegendDot color="#3b82f6" label="Order Placed" />
                  <LegendDot color="#8b5cf6" label="Expected" />
                  <LegendDot color="#10b981" label="Received" />
                  <LegendDot color="#ef4444" label="Cancelled" />
                  <LegendDot color="#f59e0b" label="Poya/Public Holiday" />
                </div>
              </div>

              <div className="px-5 pb-5">
                <div
                  className="rounded-xl border overflow-hidden"
                  style={{ borderColor: BORDER, minHeight: 520 }}
                >
                  <SupplyCalendarMini role="supplier" />
                </div>
              </div>
            </div>
          </div>

          {/* Compact table card */}
          <div className="col-span-4 md:col-span-1 md:ml-auto">
            <div
              className="rounded-2xl border bg-white p-4 md:p-5"
              style={{ borderColor: BORDER, maxWidth: 420, width: "100%" }}
            >
              <h2 className="text-lg font-semibold mb-3">📦 Materials & Orders</h2>
              <div className="overflow-hidden rounded-xl border" style={{ borderColor: BORDER }}>
                <table className="w-full text-sm">
                  <thead className="bg-[#F9FBFF]">
                    <tr className="text-left text-gray-600">
                      <th className="px-4 py-3 font-medium">Material</th>
                      <th className="px-4 py-3 font-medium text-right">Orders</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(rows.length ? rows : [{ id: "empty", name: "—", count: 0 }]).map((r, i) => (
                      <tr key={r.id || i} className="border-t" style={{ borderColor: BORDER }}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="text-base">🧩</span>
                            <span className="font-medium truncate" title={r.name}>{r.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">{r.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="text-[11px] text-gray-500 mt-3">Tip: Use “My Orders” for details.</div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
