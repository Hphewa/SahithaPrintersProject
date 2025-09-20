// frontend/src/pages/delivery/MyDeliveries.jsx
import { useEffect, useMemo, useState } from "react";
import {
  listMyDeliveries,
  updateDeliveryStatus,
  completeDelivery,
  cancelDeliveryWithReason,
} from "../../services/api";

/* ---------- theme ---------- */
const NAVY = "#0B2A6B";
const BG = "#F3F5F8";
const btnStyle = { backgroundColor: NAVY, color: "#fff", borderColor: NAVY };

/* ---------- tiny helpers ---------- */
const S = {
  assigned: ["pending_dispatch", "assigned_to_rider"],
  transit: ["dispatched", "out_for_delivery", "arriving_soon", "at_location", "delayed"],
};
function fmtDate(d) {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "-" : x.toLocaleString();
}
function shortDate(d) {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "-" : x.toLocaleDateString();
}
function mapsUrl(address) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address || "")}&travelmode=driving`;
}

/* ---- STATUS PILL (navy / #F3F5F8 / white only) ----
   - Same compact “button” size everywhere (px-4 py-1.5, rounded-full)
   - Different fills within the same palette for readability
*/
function statusBadge(s) {
  const key = String(s || "").toLowerCase();

  /** style presets within allowed palette **/
  const OUTLINE = {
    backgroundColor: "#fff",
    color: NAVY,
    border: `1px solid ${NAVY}33`,
  };
  const SOFT = {
    backgroundColor: BG,
    color: NAVY,
    border: `1px solid ${NAVY}1F`,
  };
  const FILLED = {
    backgroundColor: NAVY,
    color: "#fff",
    border: `1px solid ${NAVY}`,
  };
  const MUTED = {
    backgroundColor: "#fff",
    color: `${NAVY}99`,
    border: `1px solid ${NAVY}22`,
  };

  // choose by status
  const style =
    key === "delivered"
      ? FILLED
      : key === "dispatched" || key === "out_for_delivery"
      ? FILLED
      : key === "arriving_soon" || key === "at_location" || key === "delayed"
      ? SOFT
      : key === "cancelled"
      ? MUTED
      : /* pending_dispatch, assigned_to_rider, attempted, fallback */ OUTLINE;

  return (
    <span
      className="inline-flex items-center justify-center rounded-full text-sm font-medium"
      style={{
        padding: "0.375rem 0.9rem", // ~py-1.5 px-4
        lineHeight: 1,
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {key.replaceAll("_", " ")}
    </span>
  );
}

/* ---------- read-only note viewer ---------- */
function NoteViewModal({ open, onClose, delivery }) {
  if (!open || !delivery) return null;
  const isDelivered = delivery.status === "delivered";
  const isCancelled = delivery.status === "cancelled";
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
      <div className="bg-white w-full max-w-lg rounded-2xl p-6 shadow">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold" style={{ color: NAVY }}>
            Delivery Details — {delivery?.orderId?.orderNo}
          </h3>
          <button className="btn btn-sm" style={btnStyle} onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex gap-2 items-center">
            <span className="opacity-70">Status:</span>
            {statusBadge(delivery.status)}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="opacity-70">Delivery date</div>
              <div>{shortDate(delivery.deliveryDate)}</div>
            </div>
            <div>
              <div className="opacity-70">Address</div>
              <div className="truncate" title={delivery.address}>
                {delivery.address}
              </div>
            </div>
            <div>
              <div className="opacity-70">Dispatched</div>
              <div>{fmtDate(delivery.dispatchDate)}</div>
            </div>
            <div>
              <div className="opacity-70">Delivered at</div>
              <div>{fmtDate(delivery.completedAt)}</div>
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
          <button className="btn" style={btnStyle} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- success modal ---------- */
function SuccessModal({ open, onClose, delivery, onSaved }) {
  const [dispatchDate, setDispatchDate] = useState("");
  const [completedAt, setCompletedAt] = useState("");
  const [distanceKm, setDistanceKm] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !delivery) return;
    setErr("");
    const d1 = delivery.dispatchDate ? new Date(delivery.dispatchDate) : new Date();
    const d2 = new Date();
    const iso = (d) => {
      const y = d.getFullYear(),
        m = String(d.getMonth() + 1).padStart(2, "0"),
        dd = String(d.getDate()).padStart(2, "0");
      const hh = String(d.getHours()).padStart(2, "0"),
        mm = String(d.getMinutes()).padStart(2, "0");
      return `${y}-${m}-${dd}T${hh}:${mm}`;
    };
    setDispatchDate(iso(d1));
    setCompletedAt(iso(d2));
    setDistanceKm(String(delivery.distanceKm || ""));
    setNote(delivery.note || "");
  }, [open, delivery]);

  async function onSubmit(e) {
    e.preventDefault();
    try {
      setBusy(true);
      setErr("");
      await completeDelivery(delivery._id, {
        dispatchDate,
        completedAt,
        distanceKm: distanceKm ? Number(distanceKm) : 0,
        note,
      });
      onClose?.();
      onSaved?.();
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setBusy(false);
    }
  }

  // Optional: try auto distance using browser location & Google (if key set)
  async function autoDistance() {
    try {
      const key = process.env.REACT_APP_GOOGLE_MAPS_KEY;
      if (!navigator.geolocation) throw new Error("Geolocation unavailable");
      const pos = await new Promise((res, rej) =>
        navigator.geolocation.getCurrentPosition(res, rej, {
          enableHighAccuracy: true,
          timeout: 10000,
        })
      );
      const origin = `${pos.coords.latitude},${pos.coords.longitude}`;
      const dest = encodeURIComponent(delivery.address || "");
      if (!key) throw new Error("Set REACT_APP_GOOGLE_MAPS_KEY to auto-calc");
      const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${origin}&destinations=${dest}&key=${key}`;
      const r = await fetch(url);
      const j = await r.json();
      const meters = j?.rows?.[0]?.elements?.[0]?.distance?.value;
      if (meters != null) setDistanceKm(String((meters / 1000).toFixed(1)));
      else throw new Error("Couldn’t get distance");
    } catch (e) {
      setErr((e && e.message) || "Auto distance failed");
    }
  }

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
      <div className="bg-white w-full max-w-lg rounded-2xl p-6 shadow">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold" style={{ color: NAVY }}>
            Complete Delivery – {delivery?.orderId?.orderNo}
          </h3>
          <button className="btn btn-sm" style={btnStyle} onClick={onClose}>
            ✕
          </button>
        </div>
        {err && (
          <div className="alert mb-3" style={{ backgroundColor: `${NAVY}10`, color: NAVY }}>
            {err}
          </div>
        )}

        <form onSubmit={onSubmit} className="grid gap-3">
          <label className="form-control">
            <span className="label-text">Dispatch time</span>
            <input
              type="datetime-local"
              className="input input-bordered"
              value={dispatchDate}
              onChange={(e) => setDispatchDate(e.target.value)}
              required
            />
          </label>

          <label className="form-control">
            <span className="label-text">Completed time</span>
            <input
              type="datetime-local"
              className="input input-bordered"
              value={completedAt}
              onChange={(e) => setCompletedAt(e.target.value)}
              required
            />
          </label>

          <div className="flex items-end gap-2">
            <label className="form-control grow">
              <span className="label-text">Distance (km)</span>
              <input
                className="input input-bordered"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                placeholder="e.g. 12.5"
              />
            </label>
            <button type="button" className="btn" style={btnStyle} onClick={autoDistance}>
              Auto
            </button>
          </div>

          <label className="form-control">
            <span className="label-text">Note (optional)</span>
            <textarea
              className="textarea textarea-bordered"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn" style={btnStyle} onClick={onClose}>
              Cancel
            </button>
            <button className="btn" style={btnStyle} disabled={busy}>
              {busy ? "Saving…" : "Mark Delivered"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ---------- cancel modal ---------- */
const CANCEL_PRESETS = [
  "Customer didn’t answer",
  "Customer not at home",
  "Route not clear",
  "Wrong address",
  "Vehicle issue",
  "Weather issue",
  "Other",
];

function CancelModal({ open, onClose, delivery, onSaved }) {
  const [reason, setReason] = useState(CANCEL_PRESETS[0]);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setReason(CANCEL_PRESETS[0]);
      setNote("");
      setErr("");
    }
  }, [open]);

  async function onSubmit(e) {
    e.preventDefault();
    try {
      setBusy(true);
      setErr("");
      await cancelDeliveryWithReason(delivery._id, { reason, note });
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
      <div className="bg-white w-full max-w-lg rounded-2xl p-6 shadow">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold" style={{ color: NAVY }}>
            Cancel Delivery – {delivery?.orderId?.orderNo}
          </h3>
          <button className="btn btn-sm" style={btnStyle} onClick={onClose}>
            ✕
          </button>
        </div>
        {err && (
          <div className="alert mb-3" style={{ backgroundColor: `${NAVY}10`, color: NAVY }}>
            {err}
          </div>
        )}

        <form onSubmit={onSubmit} className="grid gap-3">
          <label className="form-control">
            <span className="label-text">Reason</span>
            <select
              className="select select-bordered"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            >
              {CANCEL_PRESETS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <label className="form-control">
            <span className="label-text">Note (optional)</span>
            <textarea
              className="textarea textarea-bordered"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn" style={btnStyle} onClick={onClose}>
              Close
            </button>
            <button className="btn" style={btnStyle} disabled={busy}>
              {busy ? "Saving…" : "Confirm Cancel"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ---------- main page ---------- */
export default function MyDeliveries() {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState("active"); // active | delivered | cancelled | all
  const [q, setQ] = useState("");

  // modals
  const [successOpen, setSuccessOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [current, setCurrent] = useState(null);

  async function load() {
    setBusy(true);
    setErr("");
    try {
      const list = await listMyDeliveries();
      setRows(list || []);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const a = rows.filter((d) => {
      const term = q.trim().toLowerCase();
      const passQ =
        !term ||
        String(d.orderId?.orderNo || "").toLowerCase().includes(term) ||
        String(d.orderId?.customerId?.first_name || d.orderId?.customerId?.name || "")
          .toLowerCase()
          .includes(term);
      const stat = d.status;
      const isActive =
        S.assigned.includes(stat) ||
        S.transit.includes(stat) ||
        stat === "attempted" ||
        stat === "delayed";
      const passF =
        filter === "all"
          ? true
          : filter === "active"
          ? isActive
          : filter === "delivered"
          ? stat === "delivered"
          : filter === "cancelled"
          ? stat === "cancelled"
          : true;
      return passQ && passF;
    });
    return a.sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt));
  }, [rows, filter, q]);

  async function setStat(d, s) {
    try {
      await updateDeliveryStatus(d._id, s);
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      {/* Header card */}
      <section className="max-w-7xl mx-auto px-4 pt-8">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-2xl font-extrabold" style={{ color: NAVY }}>
            My Deliveries
          </h2>
          <p className="text-slate-600 mt-1">Track, update, and complete your delivery tasks.</p>
        </div>
      </section>

      {/* Toolbar + table card */}
      <section className="max-w-7xl mx-auto px-4 py-6">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
            <div className="font-medium" style={{ color: NAVY }}>
              Manage deliveries
            </div>
            <div className="flex gap-2 items-center">
              <input
                className="input input-bordered w-56"
                placeholder="Search order/customer"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <select
                className="select select-bordered"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="active">active</option>
                <option value="delivered">delivered</option>
                <option value="cancelled">cancelled</option>
                <option value="all">all</option>
              </select>
              <button className="btn" style={btnStyle} onClick={load}>
                Refresh
              </button>
            </div>
          </div>

          {err && (
            <div className="alert mb-3" style={{ backgroundColor: `${NAVY}10`, color: NAVY }}>
              {err}
            </div>
          )}
          {busy && <div>Loading…</div>}
          {!busy && filtered.length === 0 && <div>No deliveries.</div>}

          {!busy && filtered.length > 0 && (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ color: NAVY }}>Order</th>
                    <th style={{ color: NAVY }}>Customer</th>
                    <th style={{ color: NAVY }}>Address</th>
                    <th style={{ color: NAVY }}>Delivery date</th>
                    <th style={{ color: NAVY }}>Status</th>
                    <th style={{ color: NAVY }}>Times</th>
                    <th></th>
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
                      <td className="max-w-xs truncate" title={d.address}>
                        {d.address}
                      </td>
                      <td>{shortDate(d.deliveryDate)}</td>
                      <td>{statusBadge(d.status)}</td>
                      <td className="text-xs">
                        {d.dispatchDate && (
                          <>
                            dispatched: {fmtDate(d.dispatchDate)}
                            <br />
                          </>
                        )}
                        {d.completedAt && <>delivered: {fmtDate(d.completedAt)}</>}
                      </td>
                      <td className="flex flex-wrap gap-2">
                        <a
                          className="btn btn-sm"
                          style={btnStyle}
                          href={mapsUrl(d.address)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open Map
                        </a>

                        {/* View details once finished (delivered/cancelled) */}
                        {["delivered", "cancelled"].includes(d.status) && (
                          <button
                            className="btn btn-sm"
                            style={btnStyle}
                            onClick={() => {
                              setCurrent(d);
                              setNoteOpen(true);
                            }}
                          >
                            View
                          </button>
                        )}

                        {/* progression actions */}
                        {S.assigned.includes(d.status) && (
                          <button
                            className="btn btn-sm"
                            style={btnStyle}
                            onClick={() => setStat(d, "dispatched")}
                          >
                            Start dispatch
                          </button>
                        )}
                        {["dispatched", "delayed"].includes(d.status) && (
                          <button
                            className="btn btn-sm"
                            style={btnStyle}
                            onClick={() => setStat(d, "out_for_delivery")}
                          >
                            On the way
                          </button>
                        )}
                        {d.status === "out_for_delivery" && (
                          <button
                            className="btn btn-sm"
                            style={btnStyle}
                            onClick={() => setStat(d, "arriving_soon")}
                          >
                            Arriving soon
                          </button>
                        )}
                        {d.status === "arriving_soon" && (
                          <button
                            className="btn btn-sm"
                            style={btnStyle}
                            onClick={() => setStat(d, "at_location")}
                          >
                            At location
                          </button>
                        )}
                        {["out_for_delivery", "arriving_soon", "at_location"].includes(d.status) && (
                          <button
                            className="btn btn-sm"
                            style={btnStyle}
                            onClick={() => {
                              setCurrent(d);
                              setSuccessOpen(true);
                            }}
                          >
                            Delivered
                          </button>
                        )}
                        {d.status !== "delivered" && d.status !== "cancelled" && (
                          <button
                            className="btn btn-sm"
                            style={btnStyle}
                            onClick={() => {
                              setCurrent(d);
                              setCancelOpen(true);
                            }}
                          >
                            Cancel
                          </button>
                        )}
                        {d.status === "out_for_delivery" && (
                          <button
                            className="btn btn-sm"
                            style={btnStyle}
                            onClick={() => setStat(d, "delayed")}
                          >
                            Delayed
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

      <SuccessModal
        open={successOpen}
        onClose={() => setSuccessOpen(false)}
        delivery={current}
        onSaved={load}
      />
      <CancelModal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        delivery={current}
        onSaved={load}
      />
      <NoteViewModal open={noteOpen} onClose={() => setNoteOpen(false)} delivery={current} />
    </div>
  );
}
