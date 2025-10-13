// frontend/src/pages/customer/orders/OrderList.jsx
import { useEffect, useRef, useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  listOrders,
  getCurrentCustomerId,
  getDeliveryByOrder,
  deleteOrder,
} from "../../../services/api";

/* -------- theme & helpers ---------- */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const POLL_MS = 5 * 60 * 1000; // 5 minutes
const PAGE_SIZE = 10;

const ORDER_READY_MATCHERS = [
  "ready",
  "ready_for",
  "ready-to",
  "marked_ready",
  "ready_to",
];

function canReorder(order) {
  const s = String(order?.status || "").toLowerCase();
  return s === "completed" || s === "cancelled";
}

function money(n) {
  const v = Number(n || 0);
  return `Rs. ${v.toLocaleString()}`;
}
function isReadyOrder(order) {
  const s = String(order?.status || "").toLowerCase();
  return ORDER_READY_MATCHERS.some((k) => s.includes(k));
}
function deliveryMode(order) {
  return (order?.deliveryMode || order?.delivery_mode || "pickup").toLowerCase();
}
function rowColor(order, drec) {
  const mode = deliveryMode(order);
  const orderDone = String(order?.status || "").toLowerCase() === "completed";
  const ready = isReadyOrder(order);

  if (mode === "pickup" && orderDone) return "bg-green-50";
  if (mode === "delivery" && orderDone && String(drec?.status || "").toLowerCase() === "delivered")
    return "bg-green-50";
  if (ready) return "bg-orange-50";
  return "";
}

/* ---------- Pills (uniform height/size) ---------- */
const PILL_BASE =
  "inline-flex h-8 items-center gap-1 px-3 rounded-full border text-sm font-medium leading-none";

function StatusPill({ status }) {
  const s = String(status || "-").toLowerCase();
  let cls = "bg-gray-100 text-gray-700 border-gray-200";

  // 🎨 requested colors
  if (s === "cancelled") cls = "bg-red-100 text-red-700 border-red-200";
  else if (s === "confirmed") cls = "bg-sky-100 text-sky-700 border-sky-200";
  else if (s === "printing") cls = "bg-purple-100 text-purple-700 border-purple-200";
  else if (s === "designing") cls = "bg-pink-100 text-pink-700 border-pink-200";
  else if (ORDER_READY_MATCHERS.some((k) => s.includes(k)))
    cls = "bg-amber-100 text-amber-700 border-amber-200"; // ready
  else if (s === "completed") cls = "bg-emerald-100 text-emerald-700 border-emerald-200";

  return (
    <span className={`${PILL_BASE} ${cls}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {status || "-"}
    </span>
  );
}
function DeliveryPill({ status }) {
  const s = String(status || "").toLowerCase();
  let cls = "bg-gray-100 text-gray-700 border-gray-200";
  if (s === "delivered") cls = "bg-emerald-100 text-emerald-700 border-emerald-200";
  else if (["dispatched", "out_for_delivery"].includes(s))
    cls = "bg-sky-100 text-sky-700 border-sky-200";
  else if (["arriving_soon", "at_location", "delayed"].includes(s))
    cls = "bg-amber-100 text-amber-700 border-amber-200";
  else if (s === "cancelled")
    cls = "bg-slate-200 text-slate-700 border-slate-300";

  return (
    <span className={`${PILL_BASE} ${cls}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {status || "—"}
    </span>
  );
}

export default function OrderList() {
  const navigate = useNavigate();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [noCustomer, setNoCustomer] = useState(false);

  // delivery map: orderId -> delivery record (or null)
  const [deliveries, setDeliveries] = useState({});
  // previous snapshots for notifications
  const prevOrderMap = useRef(new Map());
  const prevDelivMap = useRef(new Map());
  const [toasts, setToasts] = useState([]);

  // UI controls
  const [q, setQ] = useState(""); // search on orderNo, quotationNo, product
  const [status, setStatus] = useState("all"); // all | submitted | confirmed | designing | printing | ready | completed | cancelled
  const [mode, setMode] = useState("all"); // all | pickup | delivery
  const [page, setPage] = useState(1);

  function pushToast(text, kind = "info") {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }

  async function fetchOrdersAndDeliveries() {
    setLoading(true);
    try {
      const cid = await getCurrentCustomerId();
      if (!cid) {
        setNoCustomer(true);
        setRows([]);
        setDeliveries({});
        return;
      }

      const data = await listOrders({ customerId: cid, page: 1, limit: 100 });
      const list = Array.isArray(data) ? data : data?.data || [];
      const filtered = list.filter((o) => {
        const oCid =
          o?.customerId?._id ??
          o?.customerId ??
          o?.quotationId?.customerId?._id ??
          o?.quotationId?.customerId ??
          o?.quotationId?.customer?._id ??
          null;
        return String(oCid) === String(cid);
      });

      // Build a map for fast change detection
      const newOrderMap = new Map(filtered.map((o) => [o._id, String(o.status || "")]));

      // Fetch delivery for each order (only if it's delivery mode)
      const delivPairs = await Promise.all(
        filtered.map(async (o) => {
          try {
            if (deliveryMode(o) !== "delivery") return [o._id, null];
            const rec = await getDeliveryByOrder(o._id); // may be null if not assigned yet
            return [o._id, rec || null];
          } catch {
            return [o._id, null];
          }
        })
      );
      const dmap = Object.fromEntries(delivPairs);

      // Detect changes for notifications
      filtered.forEach((o) => {
        const old = prevOrderMap.current.get(o._id);
        const now = newOrderMap.get(o._id);
        if (old !== undefined && old !== now) pushToast(`Order ${o.orderNo}: status changed to ${now}`, "success");
      });
      const newDelivMap = new Map(Object.entries(dmap).map(([k, v]) => [k, String(v?.status || "")]));
      filtered.forEach((o) => {
        const old = prevDelivMap.current.get(o._id);
        const now = newDelivMap.get(o._id);
        if (old !== undefined && old !== now) if (now) pushToast(`Delivery for ${o.orderNo}: ${now}`, "info");
      });

      // commit snapshots for next diff round
      prevOrderMap.current = newOrderMap;
      prevDelivMap.current = newDelivMap;

      setRows(filtered);
      setDeliveries(dmap);
    } catch (e) {
      console.error(e);
      setRows([]);
      setDeliveries({});
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!alive) return;
      await fetchOrdersAndDeliveries();
    })();
    const id = setInterval(fetchOrdersAndDeliveries, POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // === cancel (delete) handler ===
  async function handleCancel(order) {
    const isSubmitted = String(order?.status || "").toLowerCase() === "submitted";
    if (!isSubmitted) return;

    const ok = window.confirm("Are you sure to cancel order?");
    if (!ok) return;

    try {
      await deleteOrder(order._id);
      setRows((prev) => prev.filter((x) => x._id !== order._id));
      setDeliveries((prev) => {
        const copy = { ...prev };
        delete copy[order._id];
        return copy;
      });
      pushToast(`Order ${order.orderNo} cancelled`, "success");
    } catch (e) {
      console.error(e);
      alert("Failed to cancel order. Please try again.");
    }
  }

  /* --------- client-side filter/search/paging ---------- */
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((o) => {
      // status check
      const s = String(o.status || "").toLowerCase();
      const statusOk =
        status === "all"
          ? true
          : status === "ready"
          ? ORDER_READY_MATCHERS.some((k) => s.includes(k))
          : s === status;

      if (!statusOk) return false;

      // delivery mode
      const m = deliveryMode(o);
      if (!(mode === "all" || m === mode)) return false;

      // search
      if (!term) return true;
      const orderNo = String(o.orderNo || "").toLowerCase();
      const qNo = String(o.quotationId?.quotationNo || "").toLowerCase();
      const prod = String(o.productId?.productName || "").toLowerCase();
      return orderNo.includes(term) || qNo.includes(term) || prod.includes(term);
    });
  }, [rows, q, status, mode]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageSafe = Math.min(page, totalPages);
  const pageSlice = useMemo(() => {
    const start = (pageSafe - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, pageSafe]);

  useEffect(() => {
    setPage(1);
  }, [q, status, mode]);

  // Where the data comes from

// On mount (and then every 5 minutes, and when you click Refresh), it calls:


  /* ---------- UI atoms ---------- */
  // Uniform, compact chips so they fit on one line; slightly larger standard font
  const FilterChip = ({ active, onClick, children }) => (
    <button
      type="button"
      onClick={onClick}
    className={`inline-flex h-8 min-w-[70px] justify-center items-center px-3 rounded-full text-xs border transition
        ${active
          ? "bg-white border-[color:var(--navy)] text-[color:var(--navy)] shadow-sm"
          : "bg-[color:var(--cloud)] border-transparent text-gray-700 hover:bg-white"}`}
      aria-pressed={active}
    >
      {children}
    </button>
  );
  const Th = ({ children, className = "" }) => (
    <th className={`p-3 font-semibold ${className}`}>{children}</th>
  );
  const Td = ({ children, className = "" }) => (
    <td className={`p-3 align-middle ${className}`}>{children}</td>
  );

  /* ---------- early states ---------- */
  if (noCustomer) {
    return (
      <div className="p-6">
        <div className="text-red-600 mb-2">Please sign in as a customer to view your orders.</div>
        <Link to="/login" className="text-indigo-600 hover:underline">Go to login</Link>
      </div>
    );
  }

  /* ---------- main ---------- */
  return (
    <div
      className="min-h-[70vh] p-6"
      style={{ backgroundColor: CLOUD, "--navy": NAVY, "--cloud": CLOUD }}
    >
      {/* toast area */}
      <div className="fixed right-4 top-16 z-50 space-y-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`shadow-lg rounded-xl px-4 py-3 text-sm text-white ${
              t.kind === "success" ? "bg-emerald-500" : "bg-slate-700"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>

      <div className="mx-auto max-w-7xl">
        {/* header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h1 className="text-2xl font-semibold" style={{ color: NAVY }}>
              My Orders
            </h1>
            <p className="text-sm text-gray-600">
              Track order progress, delivery, and re-order completed jobs.
            </p>
          </div>

          <button
            onClick={fetchOrdersAndDeliveries}
            className="inline-flex items-center justify-center px-4 py-2 rounded-md text-white font-medium shadow-sm hover:opacity-95"
            style={{ backgroundColor: NAVY }}
          >
            Refresh
          </button>
        </div>

        {/* controls card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-4">
          <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
            {/* Search */}
            <div className="w-full max-w-lg">
              <label className="block text-[15px] font-medium text-gray-700 mb-1">
                Search <span className="text-gray-400">(Order #, Quotation #, or Product)</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="e.g. O25-0060, Q25-0083 or 'Business Card'"
                  className="w-full rounded-md border-gray-300 bg-[color:var(--cloud)] focus:bg-white focus:border-[color:var(--navy)] focus:ring-[color:var(--navy)] pl-9 pr-3 py-2.5 text-base"
                />
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 pointer-events-none"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                >
                  <circle cx="11" cy="11" r="7" strokeWidth="1.5" />
                  <path d="M20 20l-3.5-3.5" strokeWidth="1.5" />
                </svg>
              </div>
            </div>

            {/* Quick filters */}
            <div className="min-w-0">
              <label className="block text-[15px] font-medium text-gray-700 mb-1">
                Quick filters
              </label>

              {/* Line 1: Order statuses */}
              <div className="flex items-center gap-2 pb-1">
                <FilterChip active={status === "all"} onClick={() => setStatus("all")}>
                  All
                </FilterChip>
                <FilterChip active={status === "submitted"} onClick={() => setStatus("submitted")}>
                  Submitted
                </FilterChip>
                <FilterChip active={status === "confirmed"} onClick={() => setStatus("confirmed")}>
                  Confirmed
                </FilterChip>
                <FilterChip active={status === "designing"} onClick={() => setStatus("designing")}>
                  Designing
                </FilterChip>
                <FilterChip active={status === "printing"} onClick={() => setStatus("printing")}>
                  Printing
                </FilterChip>
                <FilterChip active={status === "ready"} onClick={() => setStatus("ready")}>
                  Ready
                </FilterChip>
                <FilterChip active={status === "completed"} onClick={() => setStatus("completed")}>
                  Completed
                </FilterChip>
                <FilterChip active={status === "cancelled"} onClick={() => setStatus("cancelled")}>
                  Cancelled
                </FilterChip>
              </div>

              {/* Line 2: Delivery modes */}
              <div className="flex items-center gap-2 mt-2">
                <FilterChip active={mode === "all"} onClick={() => setMode("all")}>
                  All modes
                </FilterChip>
                <FilterChip active={mode === "pickup"} onClick={() => setMode("pickup")}>
                  Pickup
                </FilterChip>
                <FilterChip active={mode === "delivery"} onClick={() => setMode("delivery")}>
                  Delivery
                </FilterChip>
              </div>
            </div>
          </div>

          {!loading && (
            <div className="mt-3 text-xs text-gray-500">
              Showing <span className="font-medium text-gray-700">{filtered.length}</span> result
              {filtered.length === 1 ? "" : "s"}
              {filtered.length !== rows.length && <> (from {rows.length} total)</>}
            </div>
          )}
        </div>

        {/* table / content */}
        {loading ? (
          <SkeletonTable />
        ) : filtered.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead
                  className="text-left text-gray-600 text-xs uppercase tracking-wide sticky top-0 z-10"
                  style={{ backgroundColor: CLOUD }}
                >
                  <tr>
                    <Th>Order #</Th>
                    <Th>Quotation #</Th>
                    <Th>Product</Th>
                    <Th>Total</Th>
                    <Th>Order Status</Th>
                    <Th>Delivery</Th>
                    <Th>Created</Th>
                    <Th className="text-right">Edit</Th>
                    <Th>Cancel</Th>
                    <Th>Actions</Th>
                  </tr>
                </thead>
                <tbody>
                  {pageSlice.map((o, i) => {
                    const deliv = deliveries[o._id];
                    const rowCls = rowColor(o, deliv);
                    const qid = o.quotationId?._id || o.quotationId;
                    const isSubmitted = String(o.status || "").toLowerCase() === "submitted";

                    return (
                      <tr
                        key={o._id}
                        className={`${rowCls} ${i % 2 ? "bg-[color:var(--cloud)]/40" : ""} hover:bg-[color:var(--cloud)]/70 transition-colors`}
                      >
                        <Td className="font-mono text-[color:var(--navy)]">{o.orderNo || "-"}</Td>
                        <Td>{o.quotationId?.quotationNo || "-"}</Td>
                        <Td>{o.productId?.productName || "-"}</Td>
                        <Td>{money(o.totalPrice)}</Td>
                        <Td><StatusPill status={o.status} /></Td>
                        <Td>
                          {deliveryMode(o) === "delivery" ? (
                            <>
                              <DeliveryPill status={deliv?.status} />
                              {deliv?.status === "delivered" && deliv?.completedAt && (
                                <div className="text-xs opacity-70 mt-0.5">
                                  {new Date(deliv.completedAt).toLocaleDateString()}
                                </div>
                              )}
                              {!deliv && <div className="text-xs opacity-70">not assigned yet</div>}
                            </>
                          ) : (
                            <span className="text-xs opacity-60">pickup</span>
                          )}
                        </Td>
                        <Td>{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : "—"}</Td>

                        {/* EDIT (only while submitted) */}
                        <Td className="text-right">
                          <button
                            onClick={() => navigate(`/customer/orders/${o._id}/edit`)}
                            disabled={!isSubmitted}
                            className="px-3 py-1 rounded-md text-sm font-medium"
                            style={{
                              background: isSubmitted ? "#F59E0B" : "#F3F5F8",
                              color: isSubmitted ? "#FFFFFF" : "#94A3B8",
                              cursor: isSubmitted ? "pointer" : "not-allowed",
                              border: "none",
                            }}
                            title={
                              isSubmitted
                                ? "Edit this order"
                                : "You can edit only while the order is SUBMITTED"
                            }
                          >
                            Edit
                          </button>
                        </Td>

                        {/* CANCEL (same disabled look #F3F5F8) */}
                        <Td>
                          <button
                            onClick={() => handleCancel(o)}
                            disabled={!isSubmitted}
                            className="px-3 py-1 rounded-md text-sm font-medium"
                            style={{
                              background: isSubmitted ? "#EF4444" : "#F3F5F8",
                              color: isSubmitted ? "#FFFFFF" : "#94A3B8",
                              cursor: isSubmitted ? "pointer" : "not-allowed",
                              border: "none",
                            }}
                            title={
                              isSubmitted
                                ? "Cancel this order"
                                : "You can cancel only while the order is SUBMITTED"
                            }
                          >
                            Cancel
                          </button>
                        </Td>

                        <Td>
                          <div className="flex items-center gap-2">
                            <Link
                              className="px-3 py-1 rounded-md text-white hover:opacity-95"
                              style={{ backgroundColor: NAVY }}
                              to={`/customer/orders/${o._id}`}
                            >
                              View
                            </Link>
                            {canReorder(o) && qid && (
                              <Link
                                to={`/customer/orders/new?quotationId=${qid}&reorder=1`}
                                className="px-3 py-1 rounded-md border hover:bg-[color:var(--navy)] hover:text-white"
                                style={{ backgroundColor: "white", color: NAVY, borderColor: NAVY }}
                                title="Place the same order again"
                              >
                                Re-order
                              </Link>
                            )}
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
              <div
                className="flex items-center justify-between gap-3 px-4 py-3 border-t bg-white"
                role="navigation"
                aria-label="Pagination"
              >
                <span className="text-xs text-gray-600">
                  Page <span className="font-medium">{pageSafe}</span> of{" "}
                  <span className="font-medium">{totalPages}</span>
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
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- skeleton & empty ---------- */
function SkeletonTable() {
  const rows = Array.from({ length: 6 });
  const cols = 10; // updated: new Edit column
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="animate-pulse">
        <div className="h-10" style={{ backgroundColor: CLOUD }} />
        {rows.map((_, i) => (
          <div key={i} className="grid grid-cols-10 gap-3 px-3 py-3 border-t">
            {Array.from({ length: cols }).map((__, j) => (
              <div key={j} className="h-4 rounded bg-gray-200" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-10 text-center">
      <div
        className="mx-auto mb-3 h-12 w-12 rounded-full flex items-center justify-center"
        style={{ backgroundColor: CLOUD, color: NAVY }}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor">
          <path d="M4 7h16M4 12h10M4 17h7" strokeWidth="1.5" />
        </svg> 
      </div>
      <h3 className="text-lg font-semibold" style={{ color: NAVY }}>
        No orders yet
      </h3>
      <p className="text-sm text-gray-600 mt-1">Place a quotation order to get started.</p>
    </div>
  );
}
