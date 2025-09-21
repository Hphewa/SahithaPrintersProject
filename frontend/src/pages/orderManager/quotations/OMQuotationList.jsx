// frontend/src/pages/orderManager/quotations/OMQuotationList.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listQuotations, deleteQuotation } from "../../../services/api";

const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const ALL_STATUSES = ["pending", "accepted", "rejected"];
const PAGE_SIZE = 10;

// --- helpers (UI-only) ---
function money(n) {
  if (n == null) return "—";
  const v = Number(n || 0);
  return `Rs. ${v.toLocaleString()}`;
}
function sameDay(a, b = new Date()) {
  const d = new Date(a);
  return (
    d.getFullYear() === b.getFullYear() &&
    d.getMonth() === b.getMonth() &&
    d.getDate() === b.getDate()
  );
}

export default function OMQuotationList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState(""); // server filter
  const [q, setQ] = useState(""); // local search
  const [scope, setScope] = useState("all"); // all | today
  const [deletingId, setDeletingId] = useState(null);

  const [page, setPage] = useState(1); // client pagination

  async function onDelete(id) {
    if (!window.confirm("Delete this quotation? This cannot be undone.")) return;
    try {
      setDeletingId(id);
      await deleteQuotation(id);
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || "Failed to delete quotation");
    } finally {
      setDeletingId(null);
    }
  }

  async function load() {
    setLoading(true);
    try {
      const data = await listQuotations({ page: 1, limit: 100, status });
      setRows(Array.isArray(data) ? data : data?.data || []);
    } catch (e) {
      console.error(e);
      alert("Failed to load quotations");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // stats
  const stats = useMemo(() => {
    const todayArrivals = rows.filter((r) => r.createdAt && sameDay(r.createdAt));
    const pending = rows.filter((r) => String(r.status) === "pending");
    const accepted = rows.filter((r) => String(r.status) === "accepted");
    const rejected = rows.filter((r) => String(r.status) === "rejected");
    const acceptedValue = accepted.reduce(
      (sum, r) => sum + Number(r.finalPrice || 0),
      0
    );
    return {
      total: rows.length,
      todayCount: todayArrivals.length,
      pendingCount: pending.length,
      acceptedCount: accepted.length,
      rejectedCount: rejected.length,
      acceptedValue,
      todayArrivals,
    };
  }, [rows]);

  // local filter + search
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (scope === "today" && !sameDay(r.createdAt)) return false;
      if (!term) return true;
      const fields = [
        String(r.quotationNo || ""),
        String(r.productId?.productName || ""),
        String(r.paperTypeId?.paperType || ""),
        String(r.colorMode || ""),
        String(r.status || ""),
      ].map((s) => s.toLowerCase());
      return fields.some((s) => s.includes(term));
    });
  }, [rows, q, scope]);

  // pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageSlice = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  // reset to page 1 when filters/search change
  useEffect(() => {
    setPage(1);
  }, [q, scope, status, rows.length]);

  return (
    <div className="min-h-[70vh] p-6" style={{ background: CLOUD }}>
      <div className="mx-auto max-w-7xl">
        {/* Title + top actions */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h1 className="text-2xl font-semibold" style={{ color: NAVY }}>
              Customers Quotations
            </h1>
            <p className="text-sm text-gray-600">
              A quick board to track today&apos;s arrivals, pending decisions, and progress.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search # / product / paper / color / status"
                className="w-64 rounded-md border-gray-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-[color:var(--navy)] focus:ring-[color:var(--navy)]"
                style={{ "--navy": NAVY }}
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

            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600">Filter status:</label>
              <select
                className="border rounded px-2 py-1 text-sm"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">(all)</option>
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <ScopeChip active={scope === "all"} onClick={() => setScope("all")}>
                All time
              </ScopeChip>
              <ScopeChip active={scope === "today"} onClick={() => setScope("today")}>
                Today
              </ScopeChip>
            </div>
          </div>
        </div>

        {/* Stat summary */}
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 mb-4">
          <StatCard title="New today" value={stats.todayCount} hint="Arrived since midnight" dot="bg-sky-500" />
          <StatCard title="Pending decisions" value={stats.pendingCount} hint="Awaiting accept / reject" dot="bg-amber-500" />
          <StatCard title="Accepted" value={stats.acceptedCount} hint="Ready to finalize" dot="bg-emerald-500" />
          <StatCard title="Accepted value" value={money(stats.acceptedValue)} hint="Sum of final prices" dot="bg-indigo-500" />
        </div>

        {/* Today strip */}
        {stats.todayCount > 0 && (
          <div className="mb-4 rounded-xl border border-gray-200 bg-white p-3">
            <div className="text-sm font-medium mb-2" style={{ color: NAVY }}>
              Today&apos;s new quotations
            </div>
            <div className="flex flex-wrap gap-2">
              {stats.todayArrivals.slice(0, 12).map((r) => (
                <Link
                  key={r._id}
                  to={`/order-manager/quotations/${r._id}`}
                  className="text-xs rounded-full border px-3 py-1 bg-[color:var(--chip)] hover:bg-[color:var(--navy)] hover:text-white transition"
                  style={{ "--chip": CLOUD, "--navy": NAVY }}
                  title={r.productId?.productName || ""}
                >
                  {r.quotationNo || "-"} • {r.productId?.productName || "-"}
                </Link>
              ))}
              {stats.todayCount > 12 && (
                <span className="text-xs text-gray-500 self-center">
                  +{stats.todayCount - 12} more
                </span>
              )}
            </div>
          </div>
        )}

        {/* Table box + pagination footer */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          {/* header row: results info */}
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <div className="text-sm text-gray-600">
              Showing <span className="font-medium text-gray-800">{filtered.length}</span> result
              {filtered.length === 1 ? "" : "s"}
            </div>
          </div>

          {loading ? (
            <div className="p-6 text-sm text-gray-600">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-gray-600 text-sm">
              No quotations match your filters.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead
                    className="text-left text-gray-600 text-xs uppercase tracking-wide sticky top-0 z-10"
                    style={{ background: CLOUD }}
                  >
                    <tr>
                      <Th>#</Th>
                      <Th>Product</Th>
                      <Th className="text-right">Qty</Th>
                      <Th>Paper</Th>
                      <Th>Color</Th>
                      <Th>Status</Th>
                      <Th className="text-right">Final</Th>
                      <Th>Created</Th>
                      <Th>Actions</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageSlice.map((q, i) => (
                      <tr
                        key={q._id}
                        className={`${i % 2 ? "bg-[color:var(--cloud)]/40" : ""} hover:bg-[color:var(--cloud)]/70 transition-colors`}
                        style={{ "--cloud": CLOUD }}
                      >
                        <Td className="font-mono text-[color:var(--navy)]" style={{ "--navy": NAVY }}>
                          {q.quotationNo || "-"}
                        </Td>
                        <Td>{q.productId?.productName || "-"}</Td>
                        <Td className="text-right">{q.quantity}</Td>
                        <Td>{q.paperTypeId?.paperType || "-"}</Td>
                        <Td>{q.colorMode || "—"}</Td>
                        <Td><StatusBadge status={q.status} /></Td>
                        <Td className="text-right">
                          {q.status === "accepted" && q.finalPrice != null ? money(q.finalPrice) : "—"}
                        </Td>
                        <Td>{q.createdAt ? new Date(q.createdAt).toLocaleDateString() : "—"}</Td>
                        <Td>
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/order-manager/quotations/${q._id}`}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-md text-white hover:opacity-90"
                              style={{ backgroundColor: NAVY }}
                              title="Review and price this quotation"
                            >
                              <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                              >
                                <path d="M12 20l9-7-9-7-9 7 9 7z" strokeWidth="1.5" />
                              </svg>
                              Review
                            </Link>

                            <button
                              onClick={() => onDelete(q._id)}
                              disabled={deletingId === q._id}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-md border text-red-600 border-red-300 hover:bg-red-50 disabled:opacity-50"
                              title="Delete quotation"
                            >
                              <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                              >
                                <path d="M3 6h18M8 6v12m8-12v12M5 6l1 14a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-14" strokeWidth="1.5" />
                              </svg>
                              {deletingId === q._id ? "Deleting…" : "Delete"}
                            </button>
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* footer / pagination */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-t bg-white">
                <span className="text-xs text-gray-600">
                  Page <span className="font-medium">{safePage}</span> of{" "}
                  <span className="font-medium">{totalPages}</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    className="px-3 py-1.5 rounded-md border text-sm disabled:opacity-50"
                    style={{ borderColor: CLOUD }}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                  >
                    Previous
                  </button>
                  <button
                    className="px-3 py-1.5 rounded-md border text-sm disabled:opacity-50"
                    style={{ borderColor: CLOUD }}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- small UI atoms ---------- */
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
function StatusBadge({ status }) {
  const s = String(status || "pending");
  let cls = "bg-gray-100 text-gray-800 border-gray-200";
  if (s === "accepted") cls = "bg-emerald-100 text-emerald-800 border-emerald-200";
  else if (s === "rejected") cls = "bg-rose-100 text-rose-800 border-rose-200";
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-medium ${cls}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {s}
    </span>
  );
}
