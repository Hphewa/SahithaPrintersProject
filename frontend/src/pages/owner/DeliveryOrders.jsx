// frontend/src/pages/owner/DeliveryOrders.jsx
import { useEffect, useMemo, useState } from "react";
import {
  listDeliveries,
  cancelDelivery,
  updateDeliveryStatus,
  createDeliveryForOrder,
  fetchAssigneesByType,
} from "../../services/api";
import EditDeliveryModal from "./EditDeliveryModal";

// NEW: import PDF generator (no other changes)
import { generateDeliveryReport } from "../../utils/DeliveryReport";

/* ---- Theme ---- */
const NAVY = "#0B2A6B";
const BG = "#F3F5F8";

/* ---- Tiny helpers ---- */
function fmtDate(d) {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "-" : x.toLocaleDateString();
}
function fmtDateTime(d) {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "-" : x.toLocaleString();
}
function daysLeft(due) {
  if (!due) return null;
  const x = new Date(due);
  if (Number.isNaN(x.getTime())) return null;
  const today = new Date();
  today.setHours(0,0,0,0);
  x.setHours(0,0,0,0);
  return Math.round((x - today) / (1000*60*60*24));
}

/* UPDATED: lighter, meaningful, and clearly distinct colors for statuses */
function badge(s) {
  const raw = String(s || "");
  const key = raw.toLowerCase().replaceAll("_", " ").trim();

  // Pastel-style backgrounds with readable text + subtle borders
  // Distinct choices for the 5 you mentioned:
  // delivered (green), at location (purple), arriving soon (yellow),
  // dispatched (light blue), assigned to rider (orange)
  const STATUS_STYLES = {
    "delivered":         { bg: "#D1FAE5", bd: "#34D399", fg: "#065F46" }, // light green
    "at location":       { bg: "#EDE9FE", bd: "#A78BFA", fg: "#5B21B6" }, // light purple
    "arriving soon":     { bg: "#FEF9C3", bd: "#FACC15", fg: "#854D0E" }, // light yellow

    // CHANGED: dispatched is now light blue
    "dispatched":        { bg: "#DBEAFE", bd: "#60A5FA", fg: "#1E40AF" }, // light blue

    "assigned to rider": { bg: "#FFEDD5", bd: "#FB923C", fg: "#9A3412" }, // light orange

    // Keep “in transit” distinct by using cyan
    "in transit":        { bg: "#CFFAFE", bd: "#22D3EE", fg: "#155E75" }, // light cyan
    "assigned":          { bg: "#E0E7FF", bd: "#818CF8", fg: "#3730A3" }, // light indigo
    "cancelled":         { bg: "#FEE2E2", bd: "#F87171", fg: "#991B1B" }, // light red
  };

  const chosen = STATUS_STYLES[key] || { bg: "#FFFFFF", bd: `${NAVY}22`, fg: NAVY };

  return (
    <span
      className="inline-flex items-center rounded-full px-3 py-1 text-xs font-medium pill pill--status"
      style={{
        background: chosen.bg,
        color: chosen.fg,
        border: `1px solid ${chosen.bd}`,
        textTransform: "none",
      }}
    >
      {raw.replaceAll("_", " ")}
    </span>
  );
}
function dueBadge(d) {
  const dl = daysLeft(d);
  if (dl == null) return null;
  const base = {
    background: `${NAVY}0D`,
    color: NAVY,
    border: `1px solid ${NAVY}22`,
  };
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium pill pill--due"
      style={base}
    >
      {dl < 0 ? "overdue" : dl === 0 ? "today" : `${dl} day(s)`}
    </span>
  );
}
function mapsUrl(address) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address || "")}&travelmode=driving`;
}

/* ----- read-only viewer (owner sees what driver submitted) ----- */
function NoteViewModal({ open, onClose, delivery }) {
  if (!open || !delivery) return null;
  const isDelivered = delivery.status === "delivered";
  const isCancelled = delivery.status === "cancelled";
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
      <div className="bg-base-100 w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold" style={{ color: NAVY }}>
            Delivery Details — {delivery?.orderId?.orderNo}
          </h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex gap-2 items-center">
            <span className="opacity-70">Status:</span>{badge(delivery.status)}
          </div>

        <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="opacity-70">Customer</div>
              <div>{delivery.orderId?.customerId?.first_name || delivery.orderId?.customerId?.name} {delivery.orderId?.customerId?.last_name || ""}</div>
            </div>
            <div>
              <div className="opacity-70">Assigned to</div>
              <div>{delivery.assignedTo?.name || "-"}</div>
            </div>
            <div>
              <div className="opacity-70">Delivery date</div>
              <div>{fmtDate(delivery.deliveryDate)}</div>
            </div>
            <div>
              <div className="opacity-70">Address</div>
              <div className="truncate" title={delivery.address}>{delivery.address}</div>
            </div>
            <div>
              <div className="opacity-70">Dispatched</div>
              <div>{fmtDateTime(delivery.dispatchDate)}</div>
            </div>
            <div>
              <div className="opacity-70">Delivered at</div>
              <div>{fmtDateTime(delivery.completedAt)}</div>
            </div>
          </div>

          {isDelivered && (
            <>
              <div className="opacity-70">Distance (km)</div>
              <div>{delivery.distanceKm ?? 0}</div>
              <div className="opacity-70">Driver note</div>
              <div className="whitespace-pre-wrap">{delivery.note || "-"}</div>
            </>
          )}

          {isCancelled && (
            <>
              <div className="opacity-70">Cancel reason</div>
              <div>{delivery.cancelReason || "-"}</div>
              <div className="opacity-70">Cancel note</div>
              <div className="whitespace-pre-wrap">{delivery.cancelNote || "-"}</div>
            </>
          )}
        </div>

        <div className="mt-6 flex justify-end">
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

/* ----- Reassign modal (for cancelled deliveries) ----- */
function ReassignDeliveryModal({ open, onClose, delivery, onSaved }) {
  const [workers, setWorkers] = useState([]);
  const [assignedTo, setAssignedTo] = useState("");
  const [address, setAddress] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !delivery) return;
    setErr("");
    setAssignedTo("");
    setAddress(delivery.address || "");
    setNote("");
    const d = new Date();
    const y=d.getFullYear(), m=String(d.getMonth()+1).padStart(2,"0"), dd=String(d.getDate()).padStart(2,"0");
    setDate(`${y}-${m}-${dd}`);
    (async () => {
      try {
        const list = await fetchAssigneesByType("delivery");
        setWorkers(list || []);
      } catch(e) {
        setWorkers([]);
      }
    })();
  }, [open, delivery]);

  async function onSubmit(e) {
    e.preventDefault();
    if (!assignedTo) { setErr("Please choose a delivery person."); return; }
    try {
      setBusy(true); setErr("");
      await createDeliveryForOrder(delivery.orderId?._id, {
        assignedTo,
        deliveryDate: date,
        address,
        note
      });
      onClose?.();
      onSaved?.();
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center reassign-scope">
      {/*  Scoped navy/soft/white theme for this modal only */}
      <style>{`
        .reassign-scope .panel {
          background: #ffffff !important;
          border: 1px solid ${BG} !important;
          border-radius: 16px !important;
        }
        .reassign-scope .label-text { color: ${NAVY} !important; }
        .reassign-scope .select,
        .reassign-scope .input,
        .reassign-scope .textarea {
          background: #ffffff !important;
          border-color: ${BG} !important;
        }
        .reassign-scope .select:focus,
        .reassign-scope .input:focus,
        .reassign-scope .textarea:focus {
          outline: 2px solid ${NAVY}22 !important;
          box-shadow: 0 0 0 3px ${NAVY}14 !important;
        }
        .reassign-scope .btn,
        .reassign-scope .btn-primary {
          background: ${NAVY} !important;
          border-color: ${NAVY} !important;
          color: #fff !important;
          border-radius: 9999px !important;
        }
        .reassign-scope .btn-ghost {
          color: ${NAVY} !important;
          background: transparent !important;
          border: none !important;
        }
        .reassign-scope .btn:disabled {
          background: #e8ecf6 !important;
          border-color: #e8ecf6 !important;
          color: #64748b !important;
          cursor: not-allowed !important;
          opacity: 1 !important;
        }
      `}</style>

      <div className="bg-base-100 w-full max-w-lg rounded-2xl p-6 panel">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold" style={{ color: NAVY }}>
            Reassign Delivery — {delivery?.orderId?.orderNo}
          </h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        {err && (
          <div className="mb-3 rounded-lg px-3 py-2" style={{ background: `${NAVY}10`, color: NAVY }}>
            {err}
          </div>
        )}

        <form onSubmit={onSubmit} className="grid gap-3">
          <label className="form-control">
            <span className="label-text">Delivery person</span>
            <select
              className="select select-bordered"
              value={assignedTo}
              onChange={e=>setAssignedTo(e.target.value)}
              required
            >
              <option value="">— choose —</option>
              {workers.map(w => <option key={w._id} value={w._id}>{w.name}</option>)}
            </select>
          </label>

          <label className="form-control">
            <span className="label-text">Delivery date</span>
            <input
              type="date"
              className="input input-bordered"
              value={date}
              onChange={e=>setDate(e.target.value)}
              required
            />
          </label>

          <label className="form-control">
            <span className="label-text">Address</span>
            <input
              className="input input-bordered"
              value={address}
              onChange={e=>setAddress(e.target.value)}
            />
          </label>

          <label className="form-control">
            <span className="label-text">Note (optional)</span>
            <textarea
              className="textarea textarea-bordered"
              rows={3}
              value={note}
              onChange={e=>setNote(e.target.value)}
            />
          </label>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Reassign"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function DeliveryOrders() {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // UI niceties
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");

  // NEW: date range for export (optional)
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Modals
  const [editOpen, setEditOpen] = useState(false);
  const [editDelivery, setEditDelivery] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewDelivery, setViewDelivery] = useState(null);
  const [reassignOpen, setReassignOpen] = useState(false);
  const [reassignDelivery, setReassignDelivery] = useState(null);

  async function load() {
    setBusy(true);
    setErr("");
    try {
      const list = await listDeliveries();
      setRows(list || []);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { load(); }, []);

  async function onCancel(d) {
    if (!window.confirm("Cancel this delivery assignment?")) return;
    try { await cancelDelivery(d._id); await load(); }
    catch (e) { alert(e?.response?.data?.message || e.message); }
  }
  async function onMarkTransit(d) {
    try { await updateDeliveryStatus(d._id, "in_transit"); await load(); }
    catch (e) { alert(e?.response?.data?.message || e.message); }
  }
  async function onMarkDelivered(d) {
    try { await updateDeliveryStatus(d._id, "delivered"); await load(); }
    catch (e) { alert(e?.response?.data?.message || e.message); }
  }

  const filtered = useMemo(() => {
    const a = rows.filter(r =>
      (filter === "all" ? true : r.status === filter) &&
      (
        !q ||
        String(r.orderId?.orderNo || "").toLowerCase().includes(q.toLowerCase()) ||
        String(r.orderId?.customerId?.first_name || r.orderId?.customerId?.name || "")
          .toLowerCase().includes(q.toLowerCase())
      )
    );
    // newest first
    return a.sort((x,y) => new Date(y.createdAt) - new Date(x.createdAt));
  }, [rows, filter, q]);

  // NEW: Build export subset by deliveryDate range (if set)
  const exportRows = useMemo(() => {
    if (!fromDate && !toDate) return filtered;
    const from = fromDate ? new Date(fromDate) : null;
    const to   = toDate   ? new Date(toDate)   : null;
    if (to) to.setHours(23,59,59,999);
    return filtered.filter(r => {
      const d = r?.deliveryDate ? new Date(r.deliveryDate) : null;
      if (!d || Number.isNaN(d.getTime())) return false;
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    });
  }, [filtered, fromDate, toDate]);

  function renderDateRangeText() {
    if (fromDate && toDate) return `${new Date(fromDate).toLocaleDateString()} – ${new Date(toDate).toLocaleDateString()}`;
    if (fromDate && !toDate) return `From ${new Date(fromDate).toLocaleDateString()}`;
    if (!fromDate && toDate) return `Until ${new Date(toDate).toLocaleDateString()}`;
    return "";
  }

  function onDownloadReport() {
    generateDeliveryReport({
      rows: exportRows,
      dateRangeText: renderDateRangeText()
    });
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      {/* Page-scoped styles: alignment & sizing */}
      <style>{`
        .delivery-scope .btn,
        .delivery-scope .btn-primary,
        .delivery-scope .btn-success,
        .delivery-scope .btn-error,
        .delivery-scope .btn-outline {
          background: ${NAVY} !important;
          border-color: ${NAVY} !important;
          color: #fff !important;
          border-radius: 9999px !important;
          height: 36px !important;
          min-width: 120px !important;
          padding: 0 14px !important;
        }
        .delivery-scope .btn-ghost { color: ${NAVY} !important; }
        .delivery-scope .btn:disabled {
          background: #e8ecf6 !important;
          border-color: #e8ecf6 !important;
          color: #64748b !important;
          cursor: not-allowed !important;
          opacity: 1 !important;
        }

        /* Red export button */
        .delivery-scope .download-report-btn {
          background: #DC2626 !important;
          border-color: #DC2626 !important;
          color: #fff !important;
        }
        .delivery-scope .download-report-btn:hover { filter: brightness(0.95); }

        /* Outline navy View */
        .delivery-scope .view-btn {
          background: #ffffff !important;
          color: ${NAVY} !important;
          border-color: ${NAVY} !important;
        }
        .delivery-scope .view-btn:hover { background: ${NAVY}0D !important; }

        /* Uniform pill sizing for date/status chips */
        .delivery-scope .pill {
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          height: 28px !important;
          min-width: 110px !important;
          padding: 0 10px !important;
          border-radius: 9999px !important;
          font-size: 12px !important;
          font-weight: 600 !important;
          line-height: 1 !important;
          white-space: nowrap !important;
        }

        /* Center table headers/cells vertically, and center specific columns */
        .delivery-scope table th,
        .delivery-scope table td {
          vertical-align: middle !important;
        }
        .delivery-scope th.text-center,
        .delivery-scope td.text-center {
          text-align: center !important;
        }
        .delivery-scope .actions-col { width: 240px; text-align: center !important; }
        /* NEW: width for the dedicated View column */
        .delivery-scope .view-col { width: 160px; text-align: center !important; }
      `}</style>

      {/* Header card */}
      <section className="max-w-7xl mx-auto px-4 pt-8">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-2xl md:text-3xl font-extrabold" style={{ color: NAVY }}>
            Delivery Orders
          </h2>
          <p className="text-slate-600 mt-1">
            Search, filter, and manage delivery assignments.
          </p>
        </div>
      </section>

      {/* Toolbar + Export */}
      <section className="max-w-7xl mx-auto px-4 py-6 delivery-scope">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          {/* md:items-start keeps labels above fields; mt-6 aligns buttons with inputs */}
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="flex flex-wrap gap-3">
              <label className="form-control">
                <span className="label-text" style={{ color: NAVY }}>Search order/customer</span>
                <input
                  className="input input-bordered w-56"
                  placeholder="Search…"
                  value={q}
                  onChange={e => setQ(e.target.value)}
                />
              </label>

              <label className="form-control">
                <span className="label-text" style={{ color: NAVY }}>Status</span>
                <select
                  className="select select-bordered"
                  value={filter}
                  onChange={e => setFilter(e.target.value)}
                >
                  <option value="all">all</option>
                  <option value="assigned">assigned</option>
                  <option value="in_transit">in transit</option>
                  <option value="delivered">delivered</option>
                  <option value="cancelled">cancelled</option>
                </select>
              </label>

              {/* NEW: mt-6 to align button with inputs */}
              <div className="self-start mt-6">
                <button className="btn" onClick={load}>Refresh</button>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 items-start">
              <label className="form-control">
                <span className="label-text" style={{ color: NAVY }}>From</span>
                <input
                  type="date"
                  className="input input-bordered"
                  value={fromDate}
                  onChange={e => setFromDate(e.target.value)}
                />
              </label>

              <label className="form-control">
                <span className="label-text" style={{ color: NAVY }}>To</span>
                <input
                  type="date"
                  className="input input-bordered"
                  value={toDate}
                  onChange={e => setToDate(e.target.value)}
                />
              </label>

              {/* NEW: mt-6 to align button with inputs */}
              <div className="self-start mt-6">
                <button className="btn download-report-btn" onClick={onDownloadReport}>
                  Download Delivery Report
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Table */}
      <section className="max-w-7xl mx-auto px-4 pb-10 delivery-scope">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 md:p-6">
          {err && <div className="alert alert-error mb-3">{err}</div>}
          {busy && <div>Loading…</div>}
          {!busy && filtered.length === 0 && <div>No deliveries found.</div>}

          {!busy && filtered.length > 0 && (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr style={{ color: NAVY }}>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Assigned to</th>
                    <th>Address</th>
                    <th className="text-center whitespace-nowrap">Delivery date</th>
                    <th className="text-center">Status</th>
                    {/* NEW: dedicated View column */}
                    <th className="view-col">View</th>
                    <th className="actions-col"> </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((d) => (
                    <tr key={d._id}>
                      <td className="font-mono">{d.orderId?.orderNo}</td>
                      <td>
                        {d.orderId?.customerId?.first_name || d.orderId?.customerId?.name}{" "}
                        {d.orderId?.customerId?.last_name || ""}
                      </td>
                      <td>{d.assignedTo?.name}</td>
                      <td className="max-w-xs truncate" title={d.address}>{d.address}</td>

                      <td className="date-cell text-center">
                        <div className="flex items-center justify-center gap-2">
                          <span>{fmtDate(d.deliveryDate)}</span>
                          {dueBadge(d.deliveryDate)}
                        </div>
                      </td>

                      <td className="status-cell text-center">
                        {badge(d.status)}
                      </td>

                      {/* NEW: View column cell */}
                      <td className="text-center">
                        {["delivered","cancelled"].includes(d.status) ? (
                          <button
                            className="btn btn-sm view-btn"
                            onClick={() => { setViewDelivery(d); setViewOpen(true); }}
                          >
                            View
                          </button>
                        ) : null}
                      </td>

                      {/* Actions column (View removed from here) */}
                      <td className="flex flex-wrap gap-2 justify-center">
                        <a className="btn btn-sm" href={mapsUrl(d.address)} target="_blank" rel="noreferrer">Map</a>

                        {d.status === "assigned" && (
                          <>
                            <button
                              className="btn btn-sm"
                              onClick={() => { setEditDelivery(d); setEditOpen(true); }}
                            >
                              Edit
                            </button>
                            <button className="btn btn-sm" onClick={() => onCancel(d)}>Cancel</button>
                            <button className="btn btn-sm" onClick={() => onMarkTransit(d)}>Mark in transit</button>
                          </>
                        )}

                        {d.status === "in_transit" && (
                          <button className="btn btn-sm" onClick={() => onMarkDelivered(d)}>
                            Mark delivered
                          </button>
                        )}

                        {d.status === "cancelled" && (
                          <button
                            className="btn btn-sm"
                            onClick={() => { setReassignDelivery(d); setReassignOpen(true); }}
                          >
                            Reassign
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Modals */}
      <EditDeliveryModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        delivery={editDelivery}
        onSaved={load}
      />
      <NoteViewModal
        open={viewOpen}
        onClose={() => setViewOpen(false)}
        delivery={viewDelivery}
      />
      <ReassignDeliveryModal
        open={reassignOpen}
        onClose={() => setReassignOpen(false)}
        delivery={reassignDelivery}
        onSaved={load}
      />
    </div>
  );
}
