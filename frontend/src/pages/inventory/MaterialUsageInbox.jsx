// frontend/src/pages/inventory/MaterialUsageInbox.jsx
import { useEffect, useMemo, useState } from "react";
import { listUsageInbox, verifyTaskUsage } from "../../services/api";

/* ===== Brand ===== */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const WHITE = "#FFFFFF";
const DANGER = "#DC2626";
const DANGER_HOVER = "#B91C1C";

/* ===== utils ===== */
const fmt = (d) => {
  try {
    const dt = new Date(d);
    return isNaN(dt.getTime()) ? "-" : dt.toLocaleString();
  } catch {
    return "-";
  }
};
const timeAgo = (d) => {
  const t = new Date(d).getTime();
  if (isNaN(t)) return "-";
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const dd = Math.floor(h / 24);
  return `${dd}d ago`;
};
const isToday = (d) => {
  const x = new Date(d);
  if (isNaN(x.getTime())) return false;
  const now = new Date();
  return (
    x.getFullYear() === now.getFullYear() &&
    x.getMonth() === now.getMonth() &&
    x.getDate() === now.getDate()
  );
};

/* ===== Small buttons (match your colors) ===== */
function Btn({ children, className = "", ...props }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center h-9 px-3 rounded-lg transition shadow-sm disabled:opacity-60 ${className}`}
      style={{ background: NAVY, color: WHITE }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "#0a235d")}
      onMouseLeave={(e) => (e.currentTarget.style.background = NAVY)}
    >
      {children}
    </button>
  );
}
function BtnOutline({ children, className = "", ...props }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center h-9 px-3 rounded-lg border transition ${className}`}
      style={{ borderColor: NAVY, color: NAVY, background: WHITE }}
    >
      {children}
    </button>
  );
}
function BtnDanger({ children, className = "", ...props }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center h-9 px-3 rounded-lg text-white transition shadow-sm disabled:opacity-60 ${className}`}
      style={{ background: DANGER }}
      onMouseEnter={(e) => (e.currentTarget.style.background = DANGER_HOVER)}
      onMouseLeave={(e) => (e.currentTarget.style.background = DANGER)}
    >
      {children}
    </button>
  );
}
function BtnDangerOutline({ children, className = "", ...props }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center h-9 px-3 rounded-lg border transition ${className}`}
      style={{ borderColor: DANGER, color: DANGER, background: WHITE }}
    >
      {children}
    </button>
  );
}

/* ===== Modals ===== */
function VerifyModal({ open, mode, onClose, onSubmit }) {
  const [note, setNote] = useState("");
  if (!open) return null;
  const approve = mode === "approve";
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-white shadow-lg border border-gray-200 overflow-hidden">
          <div
            className="h-1.5"
            style={{ background: `linear-gradient(90deg, ${NAVY}, #4F46E5)` }}
          />
          <div className="p-5 space-y-3">
            <h3 className="text-lg font-semibold" style={{ color: NAVY }}>
              {approve ? "Approve usage" : "Reject usage"}
            </h3>
            <p className="text-sm text-gray-700">
              {approve
                ? "Optionally add a note for this approval."
                : "Provide a short reason for rejecting this submission."}
            </p>
            <textarea
              className="w-full rounded-lg border px-3 py-2 outline-none focus:ring focus:ring-blue-100"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={approve ? "Note (optional)" : "Reason (required)"}
            />
            <div className="grid grid-cols-2 gap-3 pt-1">
              <BtnOutline onClick={onClose}>Cancel</BtnOutline>
              {approve ? (
                <BtnOutline onClick={() => onSubmit({ note })}>Approve</BtnOutline>
              ) : (
                <BtnDangerOutline
                  onClick={() => onSubmit({ note })}
                  disabled={!note.trim()}
                >
                  Reject
                </BtnDangerOutline>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ReviewModal({ open, row, onClose, onApprove, onReject }) {
  if (!open || !row) return null;
  const items = Array.isArray(row.items) ? row.items : [];
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="w-full max-w-2xl rounded-2xl bg-white shadow-lg border border-gray-200 overflow-hidden">
          <div
            className="h-1.5"
            style={{ background: `linear-gradient(90deg, ${NAVY}, #4F46E5)` }}
          />
          <div className="p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold" style={{ color: NAVY }}>
                  Review Submission
                </h3>
                <div className="text-sm text-slate-600">
                  Order <b>{row.orderId?.orderNo || "-"}</b> • Task{" "}
                  <b>{row.task?.title || "-"}</b>
                </div>
                <div className="text-xs opacity-60 mt-0.5">
                  {fmt(row.submittedAt)} ({timeAgo(row.submittedAt)})
                </div>
              </div>
              <BtnOutline onClick={onClose}>Close</BtnOutline>
            </div>

            <div className="mt-4 rounded-xl border p-3" style={{ borderColor: "#eef1f5" }}>
              <div className="font-medium mb-2">Items</div>
              <div className="grid sm:grid-cols-2 gap-2">
                {items.length ? (
                  items.map((it, i) => (
                    <div
                      key={i}
                      className="rounded-lg border bg-white px-3 py-2 text-sm flex items-center gap-2"
                      style={{ borderColor: "#eef1f5" }}
                    >
                      <span className="opacity-60">
                        {it?.material?.materialId ? `[${it.material.materialId}]` : ""}
                      </span>
                      <span className="truncate">{it?.material?.name || "-"}</span>
                      <span className="ml-auto">
                        × {it?.qty}
                        {it?.material?.uom ? ` ${it.material.uom}` : ""}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-sm opacity-70">No items.</div>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 justify-end">
              <BtnOutline onClick={onApprove}>Approve</BtnOutline>
              <BtnDangerOutline onClick={onReject}>Reject</BtnDangerOutline>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ===== Page ===== */
const ALL_STATUSES = ["pending", "approved", "rejected"];

export default function MaterialUsageInbox() {
  // Table data (filtered) and all data (for KPIs)
  const [rows, setRows] = useState([]);
  const [allRows, setAllRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  // Filters
  const [status, setStatus] = useState("all"); // pending|approved|rejected|all
  const [range, setRange] = useState("all"); // today|all

  // Expand per-row (inline show more items)
  const [expanded, setExpanded] = useState({});

  // Modals
  const [verify, setVerify] = useState({ open: false, id: null, mode: "approve" });
  const [review, setReview] = useState({ open: false, row: null });

  // Load both: all (for KPIs) and filtered (for table)
  async function load() {
    setLoading(true);
    setErr("");
    try {
      // Fetch each status explicitly to truly represent "all"
      const lists = await Promise.all(
        ALL_STATUSES.map((s) => listUsageInbox({ status: s }))
      );

      // Merge & de-dupe
      const byId = new Map();
      for (const arr of lists) {
        (Array.isArray(arr) ? arr : []).forEach((r) => byId.set(r._id, r));
      }
      const mergedAll = Array.from(byId.values()).sort((a, b) => {
        const ta = new Date(a.submittedAt).getTime() || 0;
        const tb = new Date(b.submittedAt).getTime() || 0;
        return tb - ta; // newest first
        });

      setAllRows(mergedAll);

      // Table rows reflect the selected status
      const tableRows =
        status === "all" ? mergedAll : mergedAll.filter((r) => r.status === status);

      setRows(tableRows);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function doVerify(id, approve, note) {
    try {
      await verifyTaskUsage(id, { approve, note: note || "" });
      await load();
    } catch (e) {
      const r = e?.response;
      if (r?.status === 409 && r?.data?.details?.length) {
        const lines = r.data.details.map(
          (d) =>
            `${d.name || d.code || d.id}: need ${d.needed}${
              d.uom ? " " + d.uom : ""
            }, available ${d.available}${d.uom ? " " + d.uom : ""}`
        );
        alert(`Not enough stock to approve:\n\n${lines.join("\n")}`);
      } else {
        alert(r?.data?.message || e.message);
      }
    }
  }

  const MAX_COLLAPSED = 3;
  const toggle = (id) => setExpanded((s) => ({ ...s, [id]: !s[id] }));

  /* ===== Derived: KPIs & today chips ===== */
  const kpi = useMemo(() => {
    let pending = 0,
      approved = 0,
      rejected = 0,
      newToday = 0;
    for (const r of allRows) {
      if (r.status === "pending") pending++;
      else if (r.status === "approved") approved++;
      else if (r.status === "rejected") rejected++;
      if (isToday(r.submittedAt)) newToday++;
    }
    return { pending, approved, rejected, newToday };
  }, [allRows]);

  const todayChips = useMemo(
    () =>
      allRows
        .filter((r) => isToday(r.submittedAt))
        .slice(0, 6)
        .map((r) => ({
          id: r._id,
          label: `${r.orderId?.orderNo || "—"} • ${r.task?.title || "Task"}`,
        })),
    [allRows]
  );

  /* ===== Table filtering (date range only) ===== */
  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (range === "today" && !isToday(r.submittedAt)) return false;
      return true;
    });
  }, [rows, range]);

  /* ===== Render ===== */
  return (
    <div className="min-h-screen" style={{ background: CLOUD }}>
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-6">
        {/* Page header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1
              className="font-bold text-[clamp(20px,2.6vw,32px)]"
              style={{ color: NAVY }}
            >
              Material Usage Inbox
            </h1>
            <p className="opacity-70 text-sm">
              Track new submissions, take decisions, and keep stock accurate.
            </p>
          </div>
        </div>

        {/* KPI cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
          <KpiCard label="New today" value={kpi.newToday} tone="sky" hint="Arrived since midnight" />
          <KpiCard label="Pending decisions" value={kpi.pending} tone="amber" hint="Awaiting approve / reject" />
          <KpiCard label="Approved" value={kpi.approved} tone="green" hint="Ready to post" />
          <KpiCard label="Rejected" value={kpi.rejected} tone="red" hint="Needs correction" />
        </div>

        {/* Today’s chips */}
        {todayChips.length > 0 && (
          <div className="mt-4 rounded-2xl bg-white shadow p-3 border" style={{ borderColor: "#eef1f5" }}>
            <div className="text-sm font-medium mb-2" style={{ color: NAVY }}>Today’s new submissions</div>
            <div className="flex flex-wrap gap-2">
              {todayChips.map((c) => (
                <span
                  key={c.id}
                  className="px-2.5 py-1 rounded-full text-xs border bg-slate-50"
                  style={{ borderColor: "#e5e7eb" }}
                >
                  {c.label}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Filters row */}
        <div className="mt-4 bg-white rounded-2xl shadow p-3 border" style={{ borderColor: "#eef1f5" }}>
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-sm opacity-70">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="px-3 py-2 rounded-xl border bg-white"
              >
                <option value="all">(all)</option>
                <option value="pending">pending</option>
                <option value="approved">approved</option>
                <option value="rejected">rejected</option>
              </select>
            </div>

            <div className="flex items-center gap-1">
              <button
                className={`px-3 py-2 rounded-xl border text-sm ${
                  range === "all" ? "text-white" : "text-gray-700"
                }`}
                style={{
                  background: range === "all" ? NAVY : "white",
                  borderColor: range === "all" ? NAVY : "#e6eaf0",
                }}
                onClick={() => setRange("all")}
              >
                All time
              </button>
              <button
                className={`px-3 py-2 rounded-xl border text-sm ${
                  range === "today" ? "text-white" : "text-gray-700"
                }`}
                style={{
                  background: range === "today" ? NAVY : "white",
                  borderColor: range === "today" ? NAVY : "#e6eaf0",
                }}
                onClick={() => setRange("today")}
              >
                Today
              </button>
            </div>

            <div className="lg:ml-auto text-sm opacity-70">
              {filtered.length} results
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="mt-4">
          {err && (
            <div className="mb-3 rounded-xl border border-red-200 bg-red-50 text-red-700 px-3 py-2">
              {err}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl bg-white shadow p-4 border" style={{ borderColor: "#eef1f5" }}>
              Loading…
            </div>
          ) : filtered.length === 0 ? (
            <div
              className="rounded-2xl bg-white shadow p-6 border text-sm text-gray-600"
              style={{ borderColor: "#eef1f5" }}
            >
              No submissions found.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl bg-white shadow border" style={{ borderColor: "#eef1f5" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th className="whitespace-nowrap">#</th>
                    <th>Order</th>
                    <th>Task</th>
                    <th>Worker</th>
                    <th>Items</th>
                    <th>Status</th>
                    <th>Submitted</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r, idx) => {
                    const items = Array.isArray(r.items) ? r.items : [];
                    const showAll = !!expanded[r._id];
                    const visible = showAll ? items : items.slice(0, MAX_COLLAPSED);

                    const statusChip =
                      r.status === "approved"
                        ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                        : r.status === "rejected"
                        ? "bg-red-100 text-red-700 border-red-200"
                        : "bg-sky-100 text-sky-700 border-sky-200";

                    return (
                      <tr key={r._id}>
                        <td className="align-top text-sm opacity-70">
                          {String(idx + 1).padStart(2, "0")}
                        </td>
                        <td className="align-top">{r.orderId?.orderNo || "—"}</td>
                        <td className="align-top">{r.task?.title || "—"}</td>
                        <td className="align-top">{r.submittedBy?.usermail || "—"}</td>

                        <td className="align-top">
                          {items.length ? (
                            <>
                              <div className="space-y-1">
                                {visible.map((it, i) => (
                                  <div
                                    key={i}
                                    className="flex items-center gap-2 whitespace-nowrap text-sm"
                                  >
                                    <span className="opacity-60">
                                      {it?.material?.materialId ? `[${it.material.materialId}]` : ""}
                                    </span>
                                    <span className="truncate">
                                      {it?.material?.name || "-"}
                                    </span>
                                    <span className="ml-auto">
                                      × {it?.qty}
                                      {it?.material?.uom ? ` ${it.material.uom}` : ""}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              {items.length > MAX_COLLAPSED && (
                                <button
                                  className="text-xs underline mt-1"
                                  onClick={() => toggle(r._id)}
                                >
                                  {showAll ? "Show less" : `+${items.length - MAX_COLLAPSED} more`}
                                </button>
                              )}
                            </>
                          ) : (
                            "—"
                          )}
                        </td>

                        <td className="align-top">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs border ${statusChip}`}
                          >
                            {r.status}
                          </span>
                        </td>

                        <td className="align-top">
                          <div className="text-sm">{fmt(r.submittedAt)}</div>
                          <div className="text-xs opacity-60">
                            {timeAgo(r.submittedAt)}
                          </div>
                        </td>

                        <td className="align-top text-right">
                          {r.status === "pending" ? (
                            <div className="flex gap-2 justify-end">
                              <Btn onClick={() => setReview({ open: true, row: r })}>
                                Review
                              </Btn>
                              <BtnOutline
                                onClick={() =>
                                  setVerify({
                                    open: true,
                                    id: r._id,
                                    mode: "approve",
                                  })
                                }
                              >
                                Approve
                              </BtnOutline>
                              <BtnDangerOutline
                                onClick={() =>
                                  setVerify({
                                    open: true,
                                    id: r._id,
                                    mode: "reject",
                                  })
                                }
                              >
                                Reject
                              </BtnDangerOutline>
                            </div>
                          ) : (
                            <span className="opacity-60">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Approve / Reject modal */}
      <VerifyModal
        open={verify.open}
        mode={verify.mode}
        onClose={() => setVerify({ open: false, id: null, mode: "approve" })}
        onSubmit={async ({ note }) => {
          const id = verify.id;
          const approve = verify.mode === "approve";
          await doVerify(id, approve, note);
          setVerify({ open: false, id: null, mode: "approve" });
        }}
      />

      {/* Review modal */}
      <ReviewModal
        open={review.open}
        row={review.row}
        onClose={() => setReview({ open: false, row: null })}
        onApprove={() => {
          setReview({ open: false, row: null });
          setVerify({ open: true, id: review.row._id, mode: "approve" });
        }}
        onReject={() => {
          setReview({ open: false, row: null });
          setVerify({ open: true, id: review.row._id, mode: "reject" });
        }}
      />
    </div>
  );
}

/* ===== Tiny UI bits ===== */
function KpiCard({ label, value, tone, hint }) {
  const badge =
    tone === "red"
      ? "bg-red-100 text-red-700"
      : tone === "amber"
      ? "bg-amber-100 text-amber-700"
      : tone === "green"
      ? "bg-emerald-100 text-emerald-700"
      : "bg-sky-100 text-sky-800";
  return (
    <div
      className="rounded-2xl bg-white shadow p-4 border"
      style={{ borderColor: "#eef1f5" }}
    >
      <div className="text-sm opacity-80">{label}</div>
      <div
        className={`mt-1 inline-flex items-center px-3 py-1 rounded-xl text-lg font-semibold ${badge}`}
      >
        {value}
      </div>
      {hint && <div className="text-xs opacity-60 mt-1">{hint}</div>}
    </div>
  );
}
