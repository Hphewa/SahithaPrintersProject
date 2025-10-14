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

/* 🔹 notes: max characters allowed */
const NOTE_MAX = 500;

/* 🔹 NEW: outline navy + danger red styles for specific action buttons */
const btnOutlineNavy = {
  backgroundColor: "#ffffff",
  color: NAVY,
  borderColor: NAVY,
};
const btnDanger = {
  backgroundColor: "#DC2626",
  color: "#fff",
  borderColor: "#DC2626",
};

/* 🔹 NEW: uniform action button styles (same size & look) */
const ACTION_MIN_W = 130; // px – tweak if you want wider/narrower
const btnAction = {
  ...btnStyle,
  minWidth: ACTION_MIN_W,
  borderRadius: 9999,
};
const btnActionOutline = {
  ...btnOutlineNavy,
  minWidth: ACTION_MIN_W,
  borderRadius: 9999,
};
const btnActionDanger = {
  ...btnDanger,
  minWidth: ACTION_MIN_W,
  borderRadius: 9999,
};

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

/* ---- UPDATED STATUS PILL (meaningful pastel colors) ----
   - Same compact “button” size (px-4 py-1.5, rounded-full)
   - Distinct color per status, matching owner view
*/
function statusBadge(s) {
  const raw = String(s || "");
  const key = raw.toLowerCase().replaceAll("_", " ").trim();

  // bg = background, bd = border color, fg = text color
  const STATUS_STYLES = {
    "delivered":         { bg: "#D1FAE5", bd: "#34D399", fg: "#065F46" }, // light green
    "at location":       { bg: "#EDE9FE", bd: "#A78BFA", fg: "#5B21B6" }, // light purple
    "arriving soon":     { bg: "#FEF9C3", bd: "#FACC15", fg: "#854D0E" }, // light yellow
    "dispatched":        { bg: "#CFFAFE", bd: "#22D3EE", fg: "#155E75" }, // light cyan / blue
    "out for delivery":  { bg: "#DBEAFE", bd: "#60A5FA", fg: "#1E40AF" }, // light blue
    "assigned to rider": { bg: "#FFEDD5", bd: "#FB923C", fg: "#9A3412" }, // light orange

    "pending dispatch":  { bg: "#E0E7FF", bd: "#818CF8", fg: "#3730A3" }, // light indigo
    "delayed":           { bg: "#FFE4E6", bd: "#FDA4AF", fg: "#881337" }, // light rose
    "attempted":         { bg: "#F3F4F6", bd: "#9CA3AF", fg: "#374151" }, // gray
    "cancelled":         { bg: "#FEE2E2", bd: "#F87171", fg: "#991B1B" }, // light red
  };

  const chosen = STATUS_STYLES[key] || { bg: "#FFFFFF", bd: `${NAVY}22`, fg: NAVY };

  return (
    <span
      className="inline-flex items-center justify-center rounded-full text-sm font-medium"
      style={{
        padding: "0.375rem 0.9rem", // ~py-1.5 px-4
        lineHeight: 1,
        whiteSpace: "nowrap",
        backgroundColor: chosen.bg,
        color: chosen.fg,
        border: `1px solid ${chosen.bd}`,
        textTransform: "none",
      }}
    >
      {raw.replaceAll("_", " ")}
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

  /* ---------- Distance (km) validation ---------- */
  const DIST_RE = /^\d{1,4}(\.\d{1,2})?$/;

  const sanitizeDistance = (val) => {
    let s = String(val).replace(/[^\d.]/g, "");     // keep digits + dots
    s = s.replace(/(\..*)\./g, "$1");               // keep only first dot
    const [int = "", frac] = s.split(".");
    let i = int.slice(0, 4);
    let f = typeof frac === "string" ? frac.slice(0, 2) : undefined;
    s = f !== undefined ? `${i}.${f}` : i;
    if (s.length > 7) s = s.slice(0, 7);
    return s;
  };

  const isValidDistance = (val) => DIST_RE.test(val);

  async function onSubmit(e) {
    e.preventDefault();

    if (distanceKm && !isValidDistance(distanceKm)) {
      setErr("Distance must be up to 4 digits with 1–2 decimals (e.g., 12, 12.3, 9999.99).");
      return;
    }
    if (note && note.length > NOTE_MAX) {
      setErr(`Note must be ${NOTE_MAX} characters or fewer.`);
      return;
    }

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

          {/* Auto button removed — full-width distance input only */}
          <label className="form-control">
            <span className="label-text">Distance (km)</span>
            <input
              className="input input-bordered"
              value={distanceKm}
              inputMode="decimal"
              maxLength={7}
              placeholder="e.g. 12.5"
              onChange={(e) => setDistanceKm(sanitizeDistance(e.target.value))}
              onPaste={(e) => {
                e.preventDefault();
                const text = (e.clipboardData || window.clipboardData).getData("text");
                setDistanceKm(sanitizeDistance(text));
              }}
              onKeyDown={(e) => {
                const allowed = [
                  "Backspace",
                  "Delete",
                  "Tab",
                  "ArrowLeft",
                  "ArrowRight",
                  "Home",
                  "End",
                ];
                if (allowed.includes(e.key)) return;
                if (e.key === "." && !String(distanceKm).includes(".") && String(distanceKm).length < 6) return;
                if (/^[0-9]$/.test(e.key)) return;
                e.preventDefault();
              }}
            />
          </label>

          <label className="form-control">
            <span className="label-text">Note (optional)</span>
            <textarea
              className="textarea textarea-bordered"
              rows={3}
              value={note}
              maxLength={NOTE_MAX}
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
    if (note && note.length > NOTE_MAX) {
      setErr(`Note must be ${NOTE_MAX} characters or fewer.`);
      return;
    }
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
              maxLength={NOTE_MAX}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn" style={btnStyle} onClick={onClose}>
              Close
            </button>
            {/* 🔹 NEW: make confirm cancel red */}
            <button className="btn" style={btnDanger} disabled={busy}>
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
                    {/* NEW Map column header */}
                    <th style={{ color: NAVY }} className="text-center">Map</th>
                    {/* 🔹 Header renamed */}
                    <th style={{ color: NAVY }} className="text-center">Status/Cancel</th>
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

                      {/* NEW Map column cell */}
                      <td className="text-center">
                        <a
                          className="btn btn-sm"
                          style={btnAction}
                          href={mapsUrl(d.address)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open Map
                        </a>
                      </td>

                      <td className="flex flex-wrap gap-2 justify-center">
                        {/* View details once finished (delivered/cancelled) */}
                        {["delivered", "cancelled"].includes(d.status) && (
                          <button
                            className="btn btn-sm"
                            style={btnAction}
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
                            style={btnActionOutline}  /* 🔹 outline navy */
                            onClick={() => setStat(d, "dispatched")}
                          >
                            Start dispatch
                          </button>
                        )}
                        {["dispatched", "delayed"].includes(d.status) && (
                          <button
                            className="btn btn-sm"
                            style={btnActionOutline}  /* 🔹 outline navy */
                            onClick={() => setStat(d, "out_for_delivery")}
                          >
                            On the way
                          </button>
                        )}
                        {d.status === "out_for_delivery" && (
                          <button
                            className="btn btn-sm"
                            style={btnAction}
                            onClick={() => setStat(d, "arriving_soon")}
                          >
                            Arriving soon
                          </button>
                        )}
                        {d.status === "arriving_soon" && (
                          <button
                            className="btn btn-sm"
                            style={btnActionOutline}  /* 🔹 outline navy */
                            onClick={() => setStat(d, "at_location")}
                          >
                            At location
                          </button>
                        )}
                        {["out_for_delivery", "arriving_soon", "at_location"].includes(d.status) && (
                          <button
                            className="btn btn-sm"
                            style={btnActionOutline}  /* 🔹 outline navy */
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
                            style={btnActionDanger}       /* 🔹 red cancel */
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
                            style={btnAction}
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
