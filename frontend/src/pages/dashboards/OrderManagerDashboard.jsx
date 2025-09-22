// OrderManagerDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listOrders, listQuotations } from "../../services/api";

/* ---------- Brand ---------- */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const WHITE = "#FFFFFF";

/* ---------- tiny utils ---------- */
const money = (n) => `Rs. ${Number(n || 0).toLocaleString()}`;
const isSameDay = (iso, ref = new Date()) => {
  try {
    const d = new Date(iso);
    return (
      d.getFullYear() === ref.getFullYear() &&
      d.getMonth() === ref.getMonth() &&
      d.getDate() === ref.getDate()
    );
  } catch {
    return false;
  }
};

export default function OrderManagerDashboard() {
  const [orders, setOrders] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      setErr("");
      try {
        const [ordersRes, quotesRes] = await Promise.allSettled([
          listOrders?.(),
          listQuotations?.(),
        ]);

        if (!alive) return;

        if (ordersRes.status === "fulfilled") {
          setOrders(Array.isArray(ordersRes.value) ? ordersRes.value : ordersRes.value?.data || []);
        }
        if (quotesRes.status === "fulfilled") {
          setQuotations(
            Array.isArray(quotesRes.value) ? quotesRes.value : quotesRes.value?.data || []
          );
        }
        if (ordersRes.status === "rejected" && quotesRes.status === "rejected") {
          setErr("Failed to load dashboard data.");
        }
      } catch (e) {
        if (alive) setErr(e?.response?.data?.message || e.message || "Failed to load.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  /* ---------- derived metrics ---------- */
  const today = new Date();

  const ordersToday = useMemo(
    () => orders.filter((o) => isSameDay(o?.createdAt || o?.orderDate, today)),
    [orders]
  );

  const inProgress = useMemo(
    () =>
      orders.filter((o) =>
        ["submitted", "confirmed", "designing", "printing", "ready"].includes(o?.status)
      ),
    [orders]
  );

  // A) Final payment uploaded but not yet verified
  const finalPaymentArrived = useMemo(
    () =>
      orders.filter((o) => o?.payments?.final?.receiptUrl && !o?.payments?.final?.verified),
    [orders]
  );

  // B) Pickup orders that are "ready" (no delivery) → can be marked completed at counter
  const pickupReady = useMemo(
    () =>
      orders.filter((o) => {
        const mode = (o?.deliveryMode || "").toLowerCase();
        return o?.status === "ready" && mode !== "delivery";
      }),
    [orders]
  );

  // Combine A + B for the card (unique by _id)
  const verifyOrPickupList = useMemo(() => {
    const map = new Map();
    finalPaymentArrived.forEach((o) => map.set(String(o._id), { ...o, _tag: "final" }));
    pickupReady.forEach((o) => {
      const key = String(o._id);
      if (!map.has(key)) map.set(key, { ...o, _tag: "pickup" });
    });
    return Array.from(map.values());
  }, [finalPaymentArrived, pickupReady]);

  const quotationsToday = useMemo(
    () => quotations.filter((q) => isSameDay(q?.createdAt || q?.submittedAt, today)),
    [quotations]
  );

  /* ---------- UI ---------- */
  return (
    <div className="min-h-screen" style={{ background: CLOUD }}>
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {/* Header / hero */}
        <div
          className="rounded-2xl p-6 md:p-7 shadow-sm relative overflow-hidden"
          style={{ background: WHITE }}
        >
          <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full opacity-10" style={{ background: NAVY }} />
          <div className="absolute -right-12 top-10 w-40 h-40 rounded-full opacity-10" style={{ background: NAVY }} />
          <div className="relative">
            <h1 className="text-2xl md:text-3xl font-semibold" style={{ color: NAVY }}>
              Order Manager Dashboard
            </h1>
            <p className="text-gray-600 mt-1">Quick overview, notices, and shortcuts to keep jobs moving.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <QuickLink to="/order-manager/quotations" label="Review Quotations" />
              <QuickLink to="/order-manager/orders" label="Manage Orders" />
              <QuickLink to="/order-manager/reports/monthly" label="Monthly Reports" />
            </div>
          </div>
        </div>

        {/* KPI cards (unchanged counts) */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="New Quotations (Today)" value={quotationsToday.length} />
          <StatCard title="Orders Received (Today)" value={ordersToday.length} />
          <StatCard title="In Progress" value={inProgress.length} />
          <StatCard title="Final Payment Arrived (Verify)" value={finalPaymentArrived.length} tone="warn" />
        </div>

        {/* Notices Board */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* LEFT: Quotations Today */}
          <Board title="🆕 Newly Arrived Quotations (Today)">
            {loading ? (
              <SkeletonList />
            ) : quotationsToday.length === 0 ? (
              <Empty text="No new quotations today." />
            ) : (
              <ul className="space-y-2">
                {quotationsToday.slice(0, 8).map((q) => (
                  <li key={q._id}>
                    <Link
                      to={`/order-manager/quotations/${q._id}`}
                      className="block rounded-xl border bg-white px-4 py-3 hover:shadow-sm transition"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-medium" style={{ color: NAVY }}>
                            {q?.quotationNo || "—"}
                          </div>
                          <div className="text-sm text-gray-600">
                            {q?.customerId?.name || q?.customer?.name || "Customer"} •{" "}
                            {q?.productId?.productName || q?.productName || "Product"}
                          </div>
                        </div>
                        <span className="text-sm px-3 py-1.5 rounded-lg text-white" style={{ background: NAVY }}>
                          Open
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Board>

          {/* RIGHT: Orders Received Today (unchanged position after previous swap) */}
          <Board title="📥 Orders Received (Today)">
            {loading ? (
              <SkeletonList />
            ) : ordersToday.length === 0 ? (
              <Empty text="No orders received today." />
            ) : (
              <ul className="space-y-2">
                {ordersToday.slice(0, 8).map((o) => (
                  <li key={o._id}>
                    <Link
                      to={`/order-manager/orders/${o._id}`}
                      className="block rounded-xl border bg-white px-4 py-3 hover:shadow-sm transition"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-medium" style={{ color: NAVY }}>
                            {o?.orderNo || "—"}
                          </div>
                          <div className="text-sm text-gray-600">
                            {o?.productId?.productName || "Product"} • Total {money(o?.totalPrice)}
                          </div>
                        </div>
                        <StatusPill status={o?.status} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Board>

          {/* LEFT (combined): Final payments awaiting verification + Pickup Ready */}
          <Board title="💳 Final Payment Arrived (Awaiting Verification) + 🛍️ Pickup Ready">
            {loading ? (
              <SkeletonList />
            ) : verifyOrPickupList.length === 0 ? (
              <Empty text="No final payments to verify or pickup-ready orders." />
            ) : (
              <ul className="space-y-2">
                {verifyOrPickupList.slice(0, 8).map((o) => (
                  <li key={o._id}>
                    <Link
                      to={`/order-manager/orders/${o._id}`}
                      className="block rounded-xl border bg-white px-4 py-3 hover:shadow-sm transition"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-medium" style={{ color: NAVY }}>
                            {o?.orderNo || "—"}
                          </div>
                          <div className="text-sm text-gray-600">
                            {o?.customerId?.name || o?.quotationId?.customer?.name || "Customer"} •{" "}
                            {o?._tag === "final"
                              ? `Final: ${money(o?.payments?.final?.amount)}`
                              : `${(o?.deliveryMode || "pickup").toLowerCase() === "delivery" ? "Delivery" : "Pickup"} • ${o?.productId?.productName || "Product"}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {o?._tag === "final" ? (
                            <Tag tone="indigo">Final payment</Tag>
                          ) : (
                            <Tag tone="emerald">Pickup ready</Tag>
                          )}
                          <span className="text-sm px-3 py-1.5 rounded-lg text-white" style={{ background: NAVY }}>
                            {o?._tag === "final" ? "Review" : "Complete"}
                          </span>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Board>

          {/* Quick Actions (no "Go to dashboard") */}
          <Board title="⚙️ Quick Actions">
            <div className="grid sm:grid-cols-2 gap-3">
              <ActionCard title="Create new quotation" to="/order-manager/quotations" desc="Start with a customer request" />
              <ActionCard title="View all orders" to="/order-manager/orders" desc="Update stages & verify payments" />
              <ActionCard title="Monthly reports" to="/order-manager/reports/monthly" desc="Charts & KPIs" />
            </div>
          </Board>
        </div>

        {!!err && <div className="max-w-5xl mx-auto text-sm text-red-600">{err}</div>}
      </div>
    </div>
  );
}

/* ---------- small components ---------- */
function QuickLink({ to, label }) {
  return (
    <Link
      to={to}
      className="text-sm px-3 py-1.5 rounded-full text-white hover:opacity-90"
      style={{ background: NAVY }}
    >
      {label}
    </Link>
  );
}

function StatCard({ title, value, tone = "ok" }) {
  const toneMap = {
    ok: "bg-emerald-50 text-emerald-700",
    warn: "bg-amber-50 text-amber-700",
    neutral: "bg-slate-50 text-slate-700",
  };
  return (
    <div className="rounded-2xl p-4 shadow-sm bg-white border">
      <div className="text-sm text-gray-600">{title}</div>
      <div className="mt-2 flex items-center justify-between">
        <div className="text-3xl font-semibold" style={{ color: NAVY }}>
          {value}
        </div>
        <span className={`px-2 py-1 rounded-full text-xs ${toneMap[tone] || toneMap.neutral}`}>Live</span>
      </div>
    </div>
  );
}

function Board({ title, children }) {
  return (
    <div className="rounded-2xl p-5 shadow-sm border" style={{ background: WHITE }}>
      <div className="font-semibold mb-3" style={{ color: NAVY }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function StatusPill({ status }) {
  const map = {
    submitted: "bg-blue-50 text-blue-700 ring-blue-200",
    confirmed: "bg-blue-100 text-blue-800 ring-blue-200",
    designing: "bg-sky-50 text-sky-700 ring-sky-200",
    printing: "bg-blue-50 text-blue-700 ring-blue-200",
    ready: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    completed: "bg-emerald-100 text-emerald-800 ring-emerald-200",
    cancelled: "bg-red-50 text-red-700 ring-red-200",
  };
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs ring-1 ${map[status] || "bg-gray-100 text-gray-700 ring-gray-200"}`}>
      {status || "-"}
    </span>
  );
}

function Tag({ tone = "indigo", children }) {
  const map = {
    indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    slate: "bg-slate-50 text-slate-700 ring-slate-200",
  };
  return <span className={`px-2 py-0.5 rounded-full text-xs ring-1 ${map[tone]}`}>{children}</span>;
}

function ActionCard({ title, desc, to }) {
  return (
    <Link to={to} className="rounded-xl border p-4 hover:shadow bg-white">
      <div className="font-medium" style={{ color: NAVY }}>{title}</div>
      <div className="text-sm text-gray-600">{desc}</div>
    </Link>
  );
}

function Empty({ text }) {
  return <div className="text-sm text-gray-500">{text}</div>;
}

function SkeletonList() {
  return (
    <ul className="space-y-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <li key={i} className="rounded-xl border bg-white px-4 py-3">
          <div className="animate-pulse h-4 bg-gray-200 rounded w-1/2"></div>
          <div className="animate-pulse h-3 bg-gray-200 rounded w-1/3 mt-2"></div>
        </li>
      ))}
    </ul>
  );
}
