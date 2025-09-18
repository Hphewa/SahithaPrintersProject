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
function badge(s) {
  const look = {
    pending_dispatch: "badge",
    assigned_to_rider: "badge",
    dispatched: "badge-info",
    out_for_delivery: "badge-info",
    arriving_soon: "badge-warning",
    at_location: "badge-warning",
    delivered: "badge-success",
    attempted: "badge",
    delayed: "badge-warning",
    cancelled: "badge-neutral",
    // backward compatibility
    assigned: "badge-warning",
    in_transit: "badge-info"
  }[s] || "badge";
  const label = String(s || "").replaceAll("_"," ");
  return <span className={`badge ${look}`}>{label}</span>;
}
function dueBadge(d) {
  const dl = daysLeft(d);
  if (dl == null) return null;
  if (dl < 0)  return <span className="badge badge-error">overdue</span>;
  if (dl === 0) return <span className="badge badge-warning">today</span>;
  if (dl <= 2) return <span className="badge badge-warning">{dl} day(s)</span>;
  return <span className="badge badge-ghost">{dl} day(s)</span>;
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
          <h3 className="font-semibold">Delivery Details — {delivery?.orderId?.orderNo}</h3>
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
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
      <div className="bg-base-100 w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold">Reassign Delivery — {delivery?.orderId?.orderNo}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        {err && <div className="alert alert-error mb-3">{err}</div>}

        <form onSubmit={onSubmit} className="grid gap-3">
          <label className="form-control">
            <span className="label-text">Delivery person</span>
            <select className="select select-bordered" value={assignedTo} onChange={e=>setAssignedTo(e.target.value)} required>
              <option value="">— choose —</option>
              {workers.map(w => <option key={w._id} value={w._id}>{w.name}</option>)}
            </select>
          </label>

          <label className="form-control">
            <span className="label-text">Delivery date</span>
            <input type="date" className="input input-bordered" value={date} onChange={e=>setDate(e.target.value)} required />
          </label>

          <label className="form-control">
            <span className="label-text">Address</span>
            <input className="input input-bordered" value={address} onChange={e=>setAddress(e.target.value)} />
          </label>

          <label className="form-control">
            <span className="label-text">Note (optional)</span>
            <textarea className="textarea textarea-bordered" rows={3} value={note} onChange={e=>setNote(e.target.value)} />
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
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
        <h2 className="text-xl font-semibold">Delivery Orders</h2>
        <div className="flex flex-wrap gap-2 items-center">
          <input
            className="input input-bordered w-48"
            placeholder="Search order/customer"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
          <select className="select select-bordered"
                  value={filter}
                  onChange={e => setFilter(e.target.value)}>
            <option value="all">all</option>
            <option value="assigned">assigned</option>
            <option value="in_transit">in transit</option>
            <option value="delivered">delivered</option>
            <option value="cancelled">cancelled</option>
          </select>
          <button className="btn" onClick={load}>Refresh</button>
        </div>
      </div>

      {/* NEW: Export Bar (Date range + Download) */}
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <label className="form-control">
          <span className="label-text">From</span>
          <input
            type="date"
            className="input input-bordered"
            value={fromDate}
            onChange={e => setFromDate(e.target.value)}
          />
        </label>

        <label className="form-control">
          <span className="label-text">To</span>
          <input
            type="date"
            className="input input-bordered"
            value={toDate}
            onChange={e => setToDate(e.target.value)}
          />
        </label>

        <button className="btn btn-primary ml-auto" onClick={onDownloadReport}>
          Download Delivery Report
        </button>
      </div>

      {err && <div className="alert alert-error mb-3">{err}</div>}
      {busy && <div>Loading…</div>}
      {!busy && filtered.length === 0 && <div>No deliveries found.</div>}

      {!busy && filtered.length > 0 && (
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Assigned to</th>
                <th>Address</th>
                <th className="whitespace-nowrap">Delivery date</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d._id} className="">
                  <td className="font-mono">{d.orderId?.orderNo}</td>
                  <td>
                    {d.orderId?.customerId?.first_name || d.orderId?.customerId?.name}{" "}
                    {d.orderId?.customerId?.last_name || ""}
                  </td>
                  <td>{d.assignedTo?.name}</td>
                  <td className="max-w-xs truncate" title={d.address}>{d.address}</td>
                  <td className="flex items-center gap-2">
                    {fmtDate(d.deliveryDate)} {dueBadge(d.deliveryDate)}
                  </td>
                  <td>{badge(d.status)}</td>
                  <td className="flex flex-wrap gap-2">
                    <a className="btn btn-sm" href={mapsUrl(d.address)} target="_blank" rel="noreferrer">Map</a>

                    {/* NEW: View driver note / cancel details */}
                    {["delivered","cancelled"].includes(d.status) && (
                      <button
                        className="btn btn-sm"
                        onClick={() => { setViewDelivery(d); setViewOpen(true); }}
                      >
                        View
                      </button>
                    )}

                    {/* Edit / Cancel / Transit progression for old states */}
                    {d.status === "assigned" && (
                      <>
                        <button
                          className="btn btn-sm"
                          onClick={() => { setEditDelivery(d); setEditOpen(true); }}
                        >
                          Edit
                        </button>
                        <button className="btn btn-sm btn-error" onClick={() => onCancel(d)}>Cancel</button>
                        <button className="btn btn-sm" onClick={() => onMarkTransit(d)}>Mark in transit</button>
                      </>
                    )}

                    {d.status === "in_transit" && (
                      <button className="btn btn-sm btn-success" onClick={() => onMarkDelivered(d)}>
                        Mark delivered
                      </button>
                    )}

                    {/* NEW: reassign flow when cancelled */}
                    {d.status === "cancelled" && (
                      <button
                        className="btn btn-sm btn-primary"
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
