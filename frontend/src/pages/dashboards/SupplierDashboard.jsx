// frontend/src/pages/supplier/SupplierDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import SupplyCalendarMini from "../../components/SupplyCalendarMini";
import {
  listMySupplyOrders,
  listMySupplierMaterials,
  listSupplyCalendar,
} from "../../services/api";

/* ---------- Palette ---------- */
const NAVY = "#0B2A6B";
const BG = "#F3F5F8";

/* ---------- Tiny icons ---------- */
function IconBox() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="3" width="7" height="7" rx="2" fill="currentColor" opacity="0.85" />
      <rect x="14" y="3" width="7" height="7" rx="2" fill="currentColor" opacity="0.55" />
      <rect x="3" y="14" width="7" height="7" rx="2" fill="currentColor" opacity="0.55" />
      <rect x="14" y="14" width="7" height="7" rx="2" fill="currentColor" opacity="0.85" />
    </svg>
  );
}
function IconList() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="5" width="18" height="2" rx="1" fill="currentColor" />
      <rect x="3" y="11" width="14" height="2" rx="1" fill="currentColor" opacity="0.7" />
      <rect x="3" y="17" width="10" height="2" rx="1" fill="currentColor" opacity="0.45" />
    </svg>
  );
}
function IconCalendar() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M7 2v3M17 2v3M3 9h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <rect x="3" y="5" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/* ---------- Small UI atoms ---------- */
function StatCard({ title, value, hint, Icon }) {
  return (
    <div
      className="rounded-2xl border bg-white p-4 hover:shadow-sm transition"
      style={{ borderColor: "#E9EDF1" }}
    >
      <div className="flex items-center gap-3">
        <div
          className="h-10 w-10 grid place-items-center rounded-xl"
          style={{ background: "#EEF3FF", color: NAVY }}
        >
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

function LegendDot({ color, label }) {
  return (
    <div className="flex items-center gap-2">
      <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
      <span className="text-xs text-gray-600">{label}</span>
    </div>
  );
}

/* ---------- date helpers (local week Mon–Sun) ---------- */
function startOfWeek(d = new Date()) {
  const x = new Date(d);
  const day = x.getDay(); // 0 Sun … 6 Sat
  const diff = (day + 6) % 7; // days since Monday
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
function toISO(dt) {
  return dt.toISOString();
}

/* =======================================================
   Supplier Dashboard
   ======================================================= */
export default function SupplierDashboard() {
  const [stats, setStats] = useState({
    activeOrders: null,
    deliveriesThisWeek: null,
    materials: null,
  });
  const [loading, setLoading] = useState(true);

  // derive week range
  const range = useMemo(() => {
    const s = startOfWeek(new Date());
    const e = endOfWeek(new Date());
    return { s, e, startISO: toISO(s), endISO: toISO(e) };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);

        // 1) Active orders (not received/cancelled)
        let activeOrders = 0;
        try {
          const myOrders = await listMySupplyOrders({ page: 1, limit: 200 });
          const arr = Array.isArray(myOrders?.items) ? myOrders.items : Array.isArray(myOrders) ? myOrders : [];
          activeOrders = arr.filter((o) => {
            const s = (o?.status || "").toLowerCase();
            return s !== "received" && s !== "cancelled";
          }).length;
        } catch {
          activeOrders = 0;
        }

        // 2) Deliveries this week (expected)
        let deliveriesThisWeek = 0;
        try {
          const events = await listSupplyCalendar({
            role: "supplier",
            start: range.startISO,
            end: range.endISO,
          });
          const arr = Array.isArray(events) ? events : [];
          deliveriesThisWeek = arr.filter((ev) => {
            const t = (ev?.type || ev?.kind || ev?.status || "").toString().toLowerCase();
            return t.includes("expected") || t.includes("eta");
          }).length;
        } catch {
          deliveriesThisWeek = 0;
        }

        // 3) Materials you supply
        let materials = 0;
        try {
          const links = await listMySupplierMaterials();
          materials = Array.isArray(links) ? links.length : 0;
        } catch {
          materials = 0;
        }

        if (!cancelled) {
          setStats({ activeOrders, deliveriesThisWeek, materials });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [range.startISO, range.endISO]);

  return (
    <div className="min-h-screen supplier-scope" style={{ backgroundColor: BG }}>
      {/* Page-scoped button styling */}
      <style>{`
        .supplier-scope .btn-primary{
          background: ${NAVY} !important;
          border-color: ${NAVY} !important;
          color: #fff !important;
        }
      `}</style>

      {/* ---------- Hero ---------- */}
      <header
        className="w-full"
        style={{
          background: `linear-gradient(90deg, ${NAVY} 0%, #103a86 100%)`,
          color: "#fff",
        }}
      >
        <div className="mx-auto px-5 py-8" style={{ width: "98vw", maxWidth: 1200 }}>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Supplier Dashboard</h1>
          <p className="opacity-90 mt-1 text-sm md:text-base">
            Track orders from Sahitha Printers and see upcoming deliveries at a glance.
          </p>

          {/* ✅ Single CTA */}
          <div className="mt-4">
            <Link
              to="/supplier/supply-orders"
              className="btn btn-primary rounded-xl px-5 py-2 text-sm font-semibold"
            >
              My Orders
            </Link>
          </div>
        </div>
      </header>

      {/* ---------- Content ---------- */}
      <main className="mx-auto px-5 py-6" style={{ width: "98vw", maxWidth: 1200 }}>
        {/* Stats row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            title="Active orders"
            value={loading || stats.activeOrders == null ? "…" : String(stats.activeOrders)}
            hint="Orders in progress"
            Icon={IconList}
          />
          <StatCard
            title="Deliveries this week"
            value={loading || stats.deliveriesThisWeek == null ? "…" : String(stats.deliveriesThisWeek)}
            hint={`${range.s.toLocaleDateString()} – ${range.e.toLocaleDateString()}`}
            Icon={IconCalendar}
          />
          <StatCard
            title="Materials"
            value={loading || stats.materials == null ? "…" : String(stats.materials)}
            hint="Items you supply"
            Icon={IconBox}
          />
        </div>

        {/* Calendar card */}
        <section className="mt-6 rounded-2xl border bg-white" style={{ borderColor: "#E9EDF1" }}>
          <div className="px-5 pt-5 pb-2 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Raw Material Calendar</h2>
              <p className="text-sm text-gray-600">
                Hover an event to see exact dates. Click an item to view its order.
              </p>
            </div>

            {/* Compact legend */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <LegendDot color="#4F8EF7" label="Order Placed" />
              <LegendDot color="#9B6BFA" label="Expected Delivery" />
              <LegendDot color="#1DBE7B" label="Received" />
              <LegendDot color="#F25C54" label="Cancelled" />
              <LegendDot color="#F4A62A" label="Poya / Holiday" />
            </div>
          </div>

          <div className="px-3 pb-4">
            <div className="rounded-xl border overflow-hidden" style={{ borderColor: "#E9EDF1" }}>
              <SupplyCalendarMini role="supplier" />
            </div>
          </div>
        </section>

        <div className="mt-4 text-xs text-gray-500">
          Tip: Keep your ETA dates updated—owners see them on their calendar too.
        </div>
      </main>
    </div>
  );
}
