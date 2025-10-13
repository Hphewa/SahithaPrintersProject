// frontend/src/pages/orderManager/orders/OMOrderList.jsx
import { useEffect, useMemo, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { listOrders, deleteOrder } from "../../../services/api";

/* ---------- theme ---------- */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const ALL = ["submitted","confirmed","designing","printing","ready","completed","cancelled"];
const PAGE_SIZE = 12;

/* ---------- small helpers (UI-only) ---------- */
const money = (n) => `Rs. ${Number(n || 0).toLocaleString()}`;
const sameDay = (x, ref = new Date()) => {
  const d = new Date(x || 0);
  return d.getFullYear() === ref.getFullYear() &&
         d.getMonth() === ref.getMonth() &&
         d.getDate() === ref.getDate();
};
const titleCase = (s) => (s || "").replace(/(^|_)\w/g, (m) => m.toUpperCase());

/* ---------- badges ---------- */
function StatusPill({ s }) {
  const st = String(s || "-").toLowerCase();

  // default grey
  let cls = "bg-gray-100 text-gray-700 border-gray-200";

  // keep existing colors
  if (st === "completed") cls = "bg-emerald-100 text-emerald-700 border-emerald-200";
  else if (st === "ready") cls = "bg-amber-100 text-amber-700 border-amber-200";
  else if (st === "cancelled") cls = "bg-rose-100 text-rose-700 border-rose-200";
  else if (st === "submitted") cls = "bg-slate-100 text-slate-700 border-slate-200";

  // 👇 requested changes:
  else if (st === "confirmed") cls = "bg-sky-100 text-sky-700 border-sky-200";        // light blue
  else if (st === "designing") cls = "bg-pink-100 text-pink-700 border-pink-200";     // light pink
  else if (st === "printing")  cls = "bg-violet-100 text-violet-700 border-violet-200"; // light purple

  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-medium ${cls}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {st}
    </span>
  );
}

export default function OMOrderList() {
  /* data */
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  /* controls */
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [scope, setScope] = useState("all"); // all | today
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listOrders({ page: 1, limit: 100, status });
      setRows(Array.isArray(data) ? data : data?.data || []);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  async function handleDelete(orderId, orderNo) {
    const ok = window.confirm(`Remove order ${orderNo || ""}? This cannot be undone.`);
    if (!ok) return;
    try {
      await deleteOrder(orderId);
      setRows((prev) => prev.filter((o) => o._id !== orderId));
    } catch (e) {
      console.error(e);
      alert("Failed to delete order.");
    }
  }

  /* -------- derived, client-side only -------- */
  const stats = useMemo(() => {
    const today = rows.filter((o) => sameDay(o.createdAt));
    const withFinalSlipNotVerified = rows.filter((o) => {
      const fin = o?.payments?.final || {};
      return !!fin.receiptUrl && !fin.verified && String(o.status) !== "completed";
    });
    const readyAwaitingFinal = rows.filter((o) => String(o.status) === "ready" && !(o?.payments?.final?.verified));
    return {
      total: rows.length,
      todayCount: today.length,
      today,
      withFinalSlipNotVerified,
      withFinalSlipNotVerifiedCount: withFinalSlipNotVerified.length,
      readyAwaitingFinalCount: readyAwaitingFinal.length,
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((o) => {
      if (scope === "today" && !sameDay(o.createdAt)) return false;
      if (!term) return true;
      const fields = [
        o.orderNo,
        o.productId?.productName,
        `${o.customerId?.first_name || ""} ${o.customerId?.last_name || ""}`,
        o.status,
      ]
        .map((x) => String(x || "").toLowerCase());
      return fields.some((x) => x.includes(term));
    });
  }, [rows, q, scope]);

  /* paging (client-side) */
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageSafe = Math.min(page, totalPages);
  const pageSlice = useMemo(() => {
    const start = (pageSafe - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, pageSafe]);
  useEffect(() => { setPage(1); }, [q, scope, status]);

  return (
    <div className="min-h-[70vh] p-6" style={{ background: CLOUD, "--navy": NAVY }}>
      <div className="mx-auto max-w-7xl">
        {/* header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h1 className="text-2xl font-semibold" style={{ color: NAVY }}>Orders</h1>
            <p className="text-sm text-gray-600">At-a-glance board + searchable table.</p>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search order # / product / customer / status"
                className="w-72 rounded-md border-gray-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-[color:var(--navy)] focus:ring-[color:var(--navy)]"
              />
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <circle cx="11" cy="11" r="7" strokeWidth="1.5" />
                <path d="M20 20l-3.5-3.5" strokeWidth="1.5" />
              </svg>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600">Filter:</label>
              <select
                className="border rounded px-2 py-1 text-sm"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">(all)</option>
                {ALL.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <ScopeChip active={scope === "all"} onClick={() => setScope("all")}>All time</ScopeChip>
              <ScopeChip active={scope === "today"} onClick={() => setScope("today")}>Today</ScopeChip>
            </div>
          </div>
        </div>

        {/* notice board / KPIs */}
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 mb-4">
          <StatCard title="New today" value={stats.todayCount} hint="Arrived since midnight" dot="bg-sky-500" />
          <StatCard title="Final slip uploaded (not verified)" value={stats.withFinalSlipNotVerifiedCount} hint="Needs verification" dot="bg-indigo-500" />
          <StatCard title="Ready — awaiting final verify" value={stats.readyAwaitingFinalCount} hint="Then complete" dot="bg-amber-500" />
          <StatCard title="All orders" value={stats.total} hint="Loaded into table" dot="bg-slate-500" />
        </div>

        {/* “Today” & “Attention” strips */}
        {(stats.todayCount > 0 || stats.withFinalSlipNotVerifiedCount > 0) && (
          <div className="space-y-3 mb-4">
            {stats.todayCount > 0 && (
              <Strip title="Today’s new orders">
                {stats.today.slice(0, 10).map((o) => (
                  <Link key={o._id} to={`/order-manager/orders/${o._id}`} className="chip">
                    {o.orderNo} • {o.productId?.productName || "-"}
                  </Link>
                ))}
                {stats.todayCount > 10 && (
                  <span className="text-xs text-gray-500 self-center">+{stats.todayCount - 10} more</span>
                )}
              </Strip>
            )}

            {stats.withFinalSlipNotVerifiedCount > 0 && (
              <Strip title="Action needed — final slip uploaded, not verified">
                {stats.withFinalSlipNotVerified.slice(0, 10).map((o) => (
                  <Link key={o._id} to={`/order-manager/orders/${o._id}`} className="chip attention">
                    {o.orderNo} • {titleCase(o.status)}
                  </Link>
                ))}
                {stats.withFinalSlipNotVerifiedCount > 10 && (
                  <span className="text-xs text-gray-500 self-center">
                    +{stats.withFinalSlipNotVerifiedCount - 10} more
                  </span>
                )}
              </Strip>
            )}
          </div>
        )}

        {/* table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-6 text-sm text-gray-600">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-gray-600 text-sm">No orders match your filters.</div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead
                    className="text-left text-gray-600 text-xs uppercase tracking-wide sticky top-0 z-10"
                    style={{ background: CLOUD }}
                  >
                    <tr>
                      <Th>Order #</Th>
                      <Th>Customer</Th>
                      <Th>Product</Th>
                      <Th className="text-right">Total</Th>
                      <Th>Status</Th>
                      <Th>Created</Th>
                      <Th className="text-right">Actions</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageSlice.map((o, i) => {
                      const name = `${o.customerId?.first_name || ""} ${o.customerId?.last_name || ""}`.trim()
                                || o.customerId?.name || "—";
                      return (
                        <tr
                          key={o._id}
                          className={`${i % 2 ? "bg-[color:var(--cloud)]/40" : ""} hover:bg-[color:var(--cloud)]/70 transition-colors`}
                          style={{ "--cloud": CLOUD }}
                        >
                          <Td className="font-mono text-[color:var(--navy)]">{o.orderNo || "-"}</Td>
                          <Td>{name}</Td>
                          <Td>{o.productId?.productName || "-"}</Td>
                          <Td className="text-right">{money(o.totalPrice)}</Td>
                          <Td><StatusPill s={o.status} /></Td>
                          <Td>{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : "—"}</Td>
                          <Td className="text-right">
                            <div className="inline-flex gap-2">
                              <Link
                                to={`/order-manager/orders/${o._id}`}
                                className="px-3 py-1.5 rounded-md text-white hover:opacity-95"
                                style={{ backgroundColor: NAVY }}
                              >
                                Open
                              </Link>
                              <button
                                onClick={() => handleDelete(o._id, o.orderNo)}
                                className="px-3 py-1.5 rounded-md text-white hover:bg-red-700"
                                style={{ backgroundColor: "#e11d48" }}
                              >
                                Delete
                              </button>
                            </div>
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 border-t bg-white" role="navigation">
                  <span className="text-xs text-gray-600">
                    Page <span className="font-medium">{pageSafe}</span> of <span className="font-medium">{totalPages}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      className="px-3 py-1.5 rounded-md border text-sm disabled:opacity-50"
                      style={{ borderColor: CLOUD }}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={pageSafe <= 1}
                    >
                      Previous
                    </button>
                    <button
                      className="px-3 py-1.5 rounded-md border text-sm disabled:opacity-50"
                      style={{ borderColor: CLOUD }}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={pageSafe >= totalPages}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- tiny atoms ---------- */
function Th({ children, className = "" }) {
  return <th className={`p-3 font-semibold ${className}`}>{children}</th>;
}
function Td({ children, className = "" }) {
  return <td className={`p-3 align-middle ${className}`}>{children}</td>;
}
function ScopeChip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-8 min-w-[86px] justify-center items-center px-3 rounded-full text-xs border transition ${
        active
          ? "bg-white border-[color:var(--navy)] text-[color:var(--navy)] shadow-sm"
          : "bg-white/60 border-transparent text-gray-700 hover:bg-white"
      }`}
      style={{ "--navy": NAVY }}
      aria-pressed={active}
    >
      {children}
    </button>
  );
}
function StatCard({ title, value, hint, dot = "bg-gray-400" }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
        {title}
      </div>
      <div className="mt-1 text-2xl font-semibold" style={{ color: NAVY }}>
        {value}
      </div>
      <div className="text-xs text-gray-500 mt-1">{hint}</div>
    </div>
  );
}
function Strip({ title, children }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-3">
      <div className="text-sm font-medium mb-2" style={{ color: NAVY }}>{title}</div>
      <div className="flex flex-wrap gap-2">
        {children}
      </div>
      <style>{`
        .chip{
          font-size:12px; padding:6px 10px; border-radius:9999px; border:1px solid #e5e7eb;
          background:${CLOUD}; color:#0b2a6b; text-decoration:none;
        }
        .chip.attention{ background:#eef2ff; border-color:#c7d2fe; color:#4338ca; }
        .chip:hover{ background:white }
      `}</style>
    </div>
  );
}
