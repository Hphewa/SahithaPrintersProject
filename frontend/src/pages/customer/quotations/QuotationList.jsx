// frontend/src/pages/customer/quotations/QuotationList.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchQuotationsByCustomer,
  getCurrentCustomerIdStrict, // ⬅️ strict
  deleteQuotation,
  listOrders,
} from "../../../services/api";

/* ---- Brand palette ---- */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";

export default function QuotationList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [noCustomer, setNoCustomer] = useState(false);
  const [byQuote, setByQuote] = useState({}); // latest order per quotation

  // UI: local controls
  const [q, setQ] = useState(""); // search (quotation # / product)
  const [status, setStatus] = useState("all"); // all | pending | accepted | rejected
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  /* =========================
   * Data load (unchanged logic)
   * ========================= */
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);

        // must be signed in as a customer
        const customerId = await getCurrentCustomerIdStrict();
        if (!alive) return;

        if (!customerId) {
          setNoCustomer(true);
          setRows([]);
          return;
        }

        const data = await fetchQuotationsByCustomer(customerId);
        if (!alive) return;
        setRows(Array.isArray(data) ? data : []);

        // Also load my orders; backend auto-scopes to me
        const orders = await listOrders({ page: 1, limit: 1000 });
        if (!alive) return;

        // Build "latest order per quotation" map.
        // getAll() is sorted createdAt DESC, so first occurrence is latest.
        const map = {};
        (orders || []).forEach((o) => {
          const qid = o.quotationId?._id || o.quotationId;
          if (!map[qid]) map[qid] = o;
        });
        setByQuote(map);
      } catch (e) {
        console.error(e);
        if (!alive) return;
        setNoCustomer(true);
        setRows([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  /* =========================
   * Helpers (kept from yours)
   * ========================= */
  const latestOrder = (qId) => byQuote[qId] || null;
  const isActiveOrder = (o) => o && !["completed", "cancelled"].includes(o.status);

  // Enable "Order now" only when accepted + priced AND there is no active order
  const canOrder = (q) => {
    const o = latestOrder(q._id);
    return q?.status === "accepted" && q?.finalPrice != null && !isActiveOrder(o);
  };

  const fmtMoney = (n) =>
    typeof n === "number" ? `Rs. ${n.toLocaleString("en-LK")}` : "—";

  // Show price ONLY if accepted
  const visibleFinalPrice = (q) =>
    q?.status === "accepted" && typeof q?.finalPrice === "number"
      ? fmtMoney(q.finalPrice)
      : "—";

  // Handle Delete (unchanged)
  const handleDelete = async (quotationId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this quotation?"
    );
    if (!confirmDelete) return;

    try {
      await deleteQuotation(quotationId);
      setRows((prev) => prev.filter((q) => q._id !== quotationId));
      alert("Quotation deleted successfully.");
    } catch (error) {
      console.error(error);
      alert("Failed to delete quotation.");
    }
  };

  /* =========================
   * Client-side filtering / paging
   * ========================= */
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = rows.filter((r) => {
      const statusOk = status === "all" ? true : r.status === status;
      if (!statusOk) return false;

      if (!term) return true;

      const qNo = (r.quotationNo || "").toLowerCase();
      const prod =
        (r.productId?.productName ||
          r.product?.productName ||
          "").toLowerCase();

      return qNo.includes(term) || prod.includes(term);
    });

    return list;
  }, [rows, q, status]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageSafe = Math.min(page, totalPages);
  const pageSlice = useMemo(() => {
    const start = (pageSafe - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, pageSafe]);

  useEffect(() => {
    // when filters/search change, reset to first page
    setPage(1);
  }, [q, status]);

  /* =========================
   * Small UI atoms
   * ========================= */
  const StatusPill = ({ value }) => {
    const map = {
      accepted: "bg-emerald-100 text-emerald-700 border-emerald-200",
      rejected: "bg-rose-100 text-rose-700 border-rose-200",
      pending: "bg-gray-100 text-gray-700 border-gray-200",
    };
    return (
      <span
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-medium ${map[value] || "bg-gray-100 text-gray-700 border-gray-200"}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
        {value}
      </span>
    );
  };

  const FilterChip = ({ id, label }) => {
    const active = status === id;
    return (
      <button
        type="button"
        onClick={() => setStatus(id)}
        className={`px-3 py-1.5 rounded-full text-sm border transition
          ${active
            ? "bg-white border-[color:var(--navy)] text-[color:var(--navy)] shadow-sm"
            : "bg-[color:var(--cloud)] border-transparent text-gray-700 hover:bg-white"}`}
        aria-pressed={active}
      >
        {label}
      </button>
    );
  };

  /* =========================
   * Early returns
   * ========================= */
  if (!loading && noCustomer) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-semibold mb-4">My Quotations</h1>
        <div className="text-red-600">
          Please sign in as a customer to view your quotations.
        </div>
        <div className="mt-2">
          <Link to="/login" className="text-indigo-600 hover:underline">
            Go to login
          </Link>
        </div>
      </div>
    );
  }

  /* =========================
   * Main UI
   * ========================= */
  return (
    <div
      className="min-h-[70vh] p-6"
      style={{ backgroundColor: CLOUD, "--navy": NAVY, "--cloud": CLOUD }}
    >
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h1
              className="text-2xl font-semibold"
              style={{ color: NAVY }}
            >
              My Quotations
            </h1>
            <p className="text-sm text-gray-600">
              Track your quotations, place orders when accepted, or refine drafts.
            </p>
          </div>

          <Link
            to="/customer/quotations/new"
            className="inline-flex items-center justify-center px-4 py-2 rounded-md text-white font-medium shadow-sm hover:opacity-95"
            style={{ backgroundColor: NAVY }}
          >
            + New Quotation
          </Link>
        </div>

        {/* Controls */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {/* Search */}
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Search
                <span className="text-gray-400"> (quotation # or product)</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="e.g. Q25-0054 or 'Stickers'"
                  className="w-full rounded-md border-gray-300 bg-[color:var(--cloud)] focus:bg-white focus:border-[color:var(--navy)] focus:ring-[color:var(--navy)] px-10 py-2"
                />
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500 pointer-events-none"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                >
                  <circle cx="11" cy="11" r="7" strokeWidth="1.5" />
                  <path d="M20 20l-3.5-3.5" strokeWidth="1.5" />
                </svg>
              </div>
            </div>

            {/* Status chips */}
            <div className="sm:col-span-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Filter by status
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <FilterChip id="all" label="All" />
                <FilterChip id="pending" label="Pending" />
                <FilterChip id="accepted" label="Accepted" />
                <FilterChip id="rejected" label="Rejected" />
              </div>
            </div>
          </div>

          {/* Small stats */}
          {!loading && (
            <div className="mt-3 text-xs text-gray-500">
              Showing <span className="font-medium text-gray-700">{filtered.length}</span> result
              {filtered.length === 1 ? "" : "s"}
              {filtered.length !== rows.length && (
                <> (from {rows.length} total)</>
              )}
            </div>
          )}
        </div>

        {/* Content */}
        {loading ? (
          <SkeletonTable />
        ) : filtered.length === 0 ? (
          <EmptyState onCreateHref="/customer/quotations/new" />
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead
                  className="text-left text-gray-600 text-xs uppercase tracking-wide"
                  style={{ backgroundColor: CLOUD }}
                >
                  <tr>
                    <Th>Quotation #</Th>
                    <Th>Product</Th>
                    <Th className="text-right">Qty</Th>
                    <Th>Status</Th>
                    <Th>Final Price</Th>
                    <Th>Requested</Th>
                    <Th>Actions</Th>
                    <Th>Order</Th>
                  </tr>
                </thead>
                <tbody>
                  {pageSlice.map((q) => (
                    <tr
                      key={q._id}
                      className="border-t hover:bg-[color:var(--cloud)]/60"
                    >
                      <Td className="font-medium text-[color:var(--navy)]">
                        {q.quotationNo || "-"}
                      </Td>
                      <Td>
                        {q.productId?.productName ||
                          q.product?.productName ||
                          "-"}
                      </Td>
                      <Td className="text-right">{q.quantity}</Td>
                      <Td>
                        <StatusPill value={q.status} />
                      </Td>
                      <Td>{visibleFinalPrice(q)}</Td>
                      <Td>
                        {q.createdAt
                          ? new Date(q.createdAt).toLocaleDateString()
                          : "—"}
                      </Td>
                      <Td>
                        <div className="flex flex-wrap gap-2">
                          <Link
                            to={`/customer/quotations/${q._id}`}
                            className="px-3 py-1 rounded-md text-white hover:opacity-95"
                            style={{ backgroundColor: NAVY }}
                          >
                            View
                          </Link>

                          {q.status === "pending" ? (
                            <>
                              <Link
                                to={`/customer/quotations/edit/${q._id}`}
                                className="px-3 py-1 rounded-md bg-amber-500 text-white hover:bg-amber-600"
                              >
                                Edit
                              </Link>
                              <button
                                onClick={() => handleDelete(q._id)}
                                className="px-3 py-1 rounded-md bg-rose-500 text-white hover:bg-rose-600"
                              >
                                Delete
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="px-3 py-1 rounded-md bg-gray-200 text-gray-500 cursor-not-allowed">
                                Edit
                              </span>
                              <span className="px-3 py-1 rounded-md bg-gray-200 text-gray-500 cursor-not-allowed">
                                Delete
                              </span>
                            </>
                          )}
                        </div>
                      </Td>
                      <Td>
                        {canOrder(q) ? (
                          <Link
                            to={`/customer/orders/new?quotationId=${q._id}`}
                            className="px-3 py-1 rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            Order now
                          </Link>
                        ) : (() => {
                            const o = latestOrder(q._id);
                            if (o && isActiveOrder(o)) {
                              return (
                                <div className="flex items-center gap-2">
                                  <span className="px-3 py-1 rounded-md bg-gray-200 text-gray-500 cursor-not-allowed">
                                    Ordered
                                  </span>
                                  <Link
                                    to={`/customer/orders/${o._id}`}
                                    className="px-3 py-1 rounded-md text-white hover:opacity-95"
                                    style={{ backgroundColor: NAVY }}
                                    title={`View order (${o.status})`}
                                  >
                                    View order
                                  </Link>
                                </div>
                              );
                            }
                            return <span className="text-gray-400">—</span>;
                          })()}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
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

/* ---------- Tiny presentational helpers ---------- */
function Th({ children, className = "" }) {
  return (
    <th className={`p-3 font-semibold ${className}`}>{children}</th>
  );
}
function Td({ children, className = "" }) {
  return <td className={`p-3 align-middle ${className}`}>{children}</td>;
}

/* ---------- Loading skeleton & Empty state ---------- */
function SkeletonTable() {
  const rows = Array.from({ length: 6 });
  const cols = 8;
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="animate-pulse">
        <div className="h-10" style={{ backgroundColor: CLOUD }} />
        {rows.map((_, i) => (
          <div
            key={i}
            className="grid grid-cols-8 gap-3 px-3 py-3 border-t"
          >
            {Array.from({ length: cols }).map((__, j) => (
              <div key={j} className="h-4 rounded bg-gray-200" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyState({ onCreateHref }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-10 text-center">
      <div className="mx-auto mb-3 h-12 w-12 rounded-full flex items-center justify-center"
           style={{ backgroundColor: CLOUD, color: NAVY }}>
        {/* icon */}
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor">
          <path d="M4 7h16M4 12h10M4 17h7" strokeWidth="1.5" />
        </svg>
      </div>
      <h3 className="text-lg font-semibold" style={{ color: NAVY }}>
        No quotations yet
      </h3>
      <p className="text-sm text-gray-600 mt-1">
        Click “New Quotation” to create your first quotation.
      </p>
      <Link
        to={onCreateHref}
        className="inline-flex items-center justify-center mt-4 px-4 py-2 rounded-md text-white font-medium shadow-sm hover:opacity-95"
        style={{ backgroundColor: NAVY }}
      >
        + New Quotation
      </Link>
    </div>
  );
}
