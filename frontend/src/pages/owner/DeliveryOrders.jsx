import { useEffect, useMemo, useState } from "react";
import {
  listDeliveries,
  updateDelivery,
  cancelDelivery,
  updateDeliveryStatus,
} from "../../services/api";
import EditDeliveryModal from "./EditDeliveryModal";

function fmtDate(d) {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "-" : x.toLocaleDateString();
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
  const map = {
    assigned:   "badge-warning",
    in_transit: "badge-info",
    delivered:  "badge-success",
    cancelled:  "badge-neutral",
  };
  return <span className={`badge ${map[s] || "badge-ghost"}`}>{s}</span>;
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

export default function DeliveryOrders() {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // UI niceties
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");

  // Modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editDelivery, setEditDelivery] = useState(null);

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
    </div>
  );
}
