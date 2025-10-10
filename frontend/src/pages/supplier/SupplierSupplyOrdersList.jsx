import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listMySupplyOrders,
  supplierUpdateSupplyOrderStatus,
  API_BASE,
} from "../../services/api";
import { Link } from "react-router-dom";

/* ---------- Theme ---------- */
const NAVY = "#0B2A6B";
const INDIGO = "#4338ca";
const BG = "#F3F5F8";
const BORDER = "#E9EDF1";

/* soft tints used across UI (blue/white/ash palette) */
const TINTS = {
  header:   "#EEF2F7",
  viewBg:   "#E0F2FE",
  viewText: "#0C4A6E",
  viewBrd:  "#BAE6FD",
  ash:      "#F3F4F6",
  ashText:  "#6B7280",
  cancelBg: "#FEE2E2",
  cancelBr: "#FECACA",
  cancelTx: "#B91C1C",
  stat: {
    Total:     "#F8FAFC",
    Pending:   "#E8EEF9",
    Confirmed: "#E6F0FF",
    Delivered: "#EAEAFF",
    Received:  "#ECFDF5",
    Cancelled: "#FEF2F2",
  },
};

/* ---------- Helpers ---------- */
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");
const fmtLKR = (n) =>
  typeof n === "number" && isFinite(n)
    ? new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(n)
    : "—";
const absUrl = (u) =>
  !u
    ? null
    : (() => {
        try { return new URL(u).href; }
        catch { return `${API_BASE.replace(/\/$/,"")}${u.startsWith("/")?"":"/"}${u}`; }
      })();
const toISODate = (d) => {
  try {
    const x = new Date(d);
    const y = new Date(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()));
    return y.toISOString().slice(0,10);
  } catch { return ""; }
};

/* ---------- UI atoms ---------- */
const STATUS_STYLE = {
  pending:   "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  confirmed: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
  delivered: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200",
  received:  "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  cancelled: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  default:   "bg-gray-100 text-gray-700 ring-1 ring-gray-200",
};
function StatusPill({ value }) {
  const cls = STATUS_STYLE[value] || STATUS_STYLE.default;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cls}`}>
      {value || "—"}
    </span>
  );
}
function Info({ label, value }) {
  return (
    <div className="bg-gray-50 rounded-lg px-3 py-2">
      <div className="text-[11px] text-gray-500">{label}</div>
      <div className="font-medium">{value ?? "—"}</div>
    </div>
  );
}
function Modal({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border" style={{ borderColor: BORDER }}>
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold">{title}</h3>
            <button className="btn btn-ghost btn-xs" onClick={onClose}>✕</button>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

/* ---------- Component ---------- */
export default function SupplierSupplyOrdersList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Confirm + ETA modals
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    order: null,
    eta: "",
    paymentMode: "advance",
    advancePercent: 50,
  });
  const [etaModal, setEtaModal] = useState({ open: false, order: null, eta: "" });

  const load = useCallback(async () => {
    setLoading(true); setErr("");
    try {
      const data = await listMySupplyOrders({ page: 1, limit: 100 });
      setRows(Array.isArray(data) ? data : (data.data || []));
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const stats = useMemo(() => {
    const s = { total: rows.length, pending: 0, confirmed: 0, delivered: 0, cancelled: 0, received: 0 };
    rows.forEach(r => { s[r.status] = (s[r.status] || 0) + 1; });
    return s;
  }, [rows]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    let list = rows;
    if (t) {
      list = list.filter(r =>
        [ r.material?.materialId, r.material?.name, r.material?.category, r.status, r.orderedBy?.usermail ]
          .filter(Boolean).some(x => String(x).toLowerCase().includes(t))
      );
    }
    if (statusFilter !== "all") list = list.filter(r => r.status === statusFilter);
    return list;
  }, [rows, q, statusFilter]);

  const isLocked = (status) => ["delivered","cancelled","received"].includes(String(status||"").toLowerCase());

  /* ---------- Date guards ---------- */
  function getPlacedDate(o) {
    return new Date(o?.createdAt || o?.orderedAt || o?.orderDate || Date.now());
  }
  function isEtaInRange(o, etaStr) {
    if (!etaStr) return false;
    const eta = new Date(etaStr);
    const placed = getPlacedDate(o);
    const need = new Date(o?.needDate || o?.needBy);
    // normalize to date-only
    const d0 = new Date(placed.getFullYear(), placed.getMonth(), placed.getDate());
    const d1 = new Date(need.getFullYear(), need.getMonth(), need.getDate());
    const de = new Date(eta.getFullYear(), eta.getMonth(), eta.getDate());
    return de >= d0 && de <= d1;
  }

  /* ---------- Actions ---------- */
  async function doConfirm() {
    const o = confirmModal.order;
    if (!o) return;

    if (!isEtaInRange(o, confirmModal.eta)) {
      const min = toISODate(getPlacedDate(o));
      const max = toISODate(o.needDate || o.needBy);
      alert(`Pick a date between ${min} and ${max}.`);
      return;
    }
    const pct = Number(confirmModal.advancePercent || 50);
    if (confirmModal.paymentMode === "advance" && !(pct >= 1 && pct <= 100)) {
      alert("Advance percent must be between 1 and 100.");
      return;
    }

    const payload = {
      status: "confirmed",
      etaDate: confirmModal.eta,
      paymentMode: confirmModal.paymentMode,
      advancePercent: confirmModal.paymentMode === "advance" ? pct : undefined,
    };
    await supplierUpdateSupplyOrderStatus(o._id, payload);
    setConfirmModal({ open:false, order:null, eta:"", paymentMode:"advance", advancePercent:50 });
    await load();
  }
  async function doDeliver(order) {
    if (isLocked(order.status) || order.status !== "confirmed") return;
    await supplierUpdateSupplyOrderStatus(order._id, { status: "delivered" });
    await load();
  }
  async function doCancel(order)  {
    if (isLocked(order.status) || order.status !== "pending") return;
    await supplierUpdateSupplyOrderStatus(order._id, { status: "cancelled" });
    await load();
  }
  async function doChangeEta(order, eta) {
    if (isLocked(order.status) || order.status !== "confirmed") return;
    if (!isEtaInRange(order, eta)) {
      const min = toISODate(getPlacedDate(order));
      const max = toISODate(order.needDate || order.needBy);
      alert(`Pick a date between ${min} and ${max}.`);
      return;
    }
    await supplierUpdateSupplyOrderStatus(order._id, { etaDate: eta });
    setEtaModal({ open: false, order: null, eta: "" });
    await load();
  }

  /* ---------- UI ---------- */
  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      {/* Header */}
      <div className="w-full" style={{ background:`linear-gradient(90deg, ${NAVY} 0%, rgba(11,42,107,0.92) 100%)`, color:"#fff" }}>
        <div className="mx-auto px-6 py-6" style={{ width:"98vw", maxWidth:1200 }}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold">My Supply Orders</h1>
              <p className="text-sm opacity-90">All actions visible. Status first.</p>
            </div>
            <Link
              className="rounded-xl px-4 py-2.5 text-sm font-semibold shadow-md"
              style={{ background:"#FFFFFF", color:NAVY, border:`1px solid ${BORDER}` }}
              to="/supplier"
              title="Back to dashboard"
            >
              ⟵ Back to dashboard
            </Link>
          </div>
        </div>
      </div>

      {/* Stats + toolbar */}
      <div className="mx-auto px-6 py-6" style={{ width:"98vw", maxWidth:1200 }}>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-4">
          {[
            ["Total", stats.total],
            ["Pending", stats.pending],
            ["Confirmed", stats.confirmed],
            ["Delivered", stats.delivered],
            ["Received", stats.received],
            ["Cancelled", stats.cancelled],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-2xl border p-3 shadow-sm"
              style={{borderColor:BORDER, background:TINTS.stat[label] || "#fff"}}
            >
              <div className="text-xs opacity-70">{label}</div>
              <div className="text-2xl font-bold">{value ?? 0}</div>
            </div>
          ))}
        </div>

        <div className="bg-white border rounded-2xl p-3 md:p-4 mb-4 shadow-sm" style={{borderColor:BORDER}}>
          <div className="flex flex-col md:flex-row gap-3 md:items-center">
            <div className="relative flex-1">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by material • status • manager email…"
                className="input input-bordered w-full rounded-xl px-10"
                style={{borderColor:BORDER}}
              />
              <svg width="18" height="18" className="absolute left-3 top-1/2 -translate-y-1/2 opacity-60" viewBox="0 0 24 24" fill="none">
                <path d="M21 21l-4.3-4.3M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15z" stroke="#334155" strokeWidth="1.6" strokeLinecap="round"/>
              </svg>
            </div>
            <select className="select select-bordered rounded-xl" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{borderColor:BORDER}}>
              {["all","pending","confirmed","delivered","received","cancelled"].map(s => <option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}
            </select>
          </div>
        </div>

        {err && <div className="alert alert-error mb-3 text-sm">{err}</div>}

        {/* Desktop table */}
        <div className="hidden md:block overflow-auto rounded-2xl border bg-white shadow-sm" style={{borderColor:BORDER}}>
          <table className="min-w-full text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="text-left text-gray-700" style={{ background:TINTS.header }}>
                <th className="px-4 py-3">Material</th>
                <th className="px-4 py-3">Qty</th>
                <th className="px-4 py-3">Need by</th>
                <th className="px-4 py-3">ETA</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">View Order</th>
                <th className="px-4 py-3 w-[28rem]" align="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-gray-500">Loading…</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-gray-500">No orders found.</td></tr>
              ) : (
                filtered.map((r) => {
                  const unit  = r.unitPrice ?? r.initialUnitPrice ?? null;
                  const total = unit != null ? Number(r.quantity || 0) * unit : null;
                  const s = (r.status || "").toLowerCase();

                  const canConfirm = s === "pending";
                  const canDeliver = s === "confirmed";
                  const canChangeEta = s === "confirmed";
                  const canCancel = s === "pending";

                  const btnBase = "rounded-lg px-3 text-sm font-medium border w-full h-9";
                  return (
                    <tr key={r._id} className="border-t hover:bg-gray-50/60">
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">{r.material?.name || "—"}</div>
                        <div className="text-xs text-gray-500">{r.material?.materialId} • {r.material?.category}</div>
                      </td>
                      <td className="px-4 py-3">{r.quantity}</td>
                      <td className="px-4 py-3">{fmtDate(r.needDate)}</td>
                      <td className="px-4 py-3">{fmtDate(r.supplierEtaDate)}</td>
                      <td className="px-4 py-3">
                        <div>{unit != null ? fmtLKR(unit) : "—"}</div>
                        <div className="text-xs text-gray-500">{total != null ? <>Total {fmtLKR(total)}</> : "—"}</div>
                      </td>
                      <td className="px-4 py-3"><StatusPill value={r.status} /></td>

                      {/* View Order column */}
                      <td className="px-4 py-3">
                        <Link
                          className={btnBase}
                          style={{borderColor:TINTS.viewBrd, background:TINTS.viewBg, color:TINTS.viewText}}
                          to={`/supplier/supply-orders/${r._id}`}
                          title="Open full details & payments"
                        >
                          View
                        </Link>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            className={btnBase}
                            style={{ background: canConfirm ? NAVY : TINTS.ash, color: canConfirm ? "#fff" : TINTS.ashText, borderColor: canConfirm ? NAVY : BORDER }}
                            onClick={() => {
                              const placed = toISODate(getPlacedDate(r));
                              const max = toISODate(r.needDate || r.needBy);
                              setConfirmModal({
                                open: true,
                                order: r,
                                eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : ""),
                                paymentMode: r.paymentMode || "advance",
                                advancePercent: r.advancePercent || 50,
                                minDate: placed,
                                maxDate: max,
                              })
                            }}
                            disabled={!canConfirm}
                            title={canConfirm ? "Confirm terms & ETA" : "Only for pending orders"}
                          >
                            Confirm
                          </button>

                          <button
                            className={btnBase}
                            style={{ background: canDeliver ? INDIGO : TINTS.ash, color: canDeliver ? "#fff" : TINTS.ashText, borderColor: canDeliver ? INDIGO : BORDER }}
                            onClick={() => doDeliver(r)}
                            disabled={!canDeliver}
                            title={canDeliver ? "Mark as delivered" : "Available after confirmation"}
                          >
                            Deliver
                          </button>

                          <button
                            className={btnBase}
                            style={{ background:"#fff", color:"#111827", borderColor: canChangeEta ? NAVY : BORDER, opacity: canChangeEta ? 1 : 0.6 }}
                            onClick={() => setEtaModal({
                              open: true,
                              order: r,
                              eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : ""),
                              minDate: toISODate(getPlacedDate(r)),
                              maxDate: toISODate(r.needDate || r.needBy)
                            })}
                            disabled={!canChangeEta}
                            title={canChangeEta ? "Change promised delivery date" : "ETA can be changed only when confirmed"}
                          >
                            Change ETA
                          </button>

                          <button
                            className={btnBase}
                            style={{ background:TINTS.cancelBg, color:TINTS.cancelTx, borderColor:TINTS.cancelBr, opacity: canCancel ? 1 : 0.6 }}
                            onClick={() => doCancel(r)}
                            disabled={!canCancel}
                            title={canCancel ? "Reject this order" : "Cannot cancel in this stage"}
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        {!loading && filtered.length > 0 && (
          <div className="grid gap-3 md:hidden">
            {filtered.map((r) => {
              const unit  = r.unitPrice ?? r.initialUnitPrice ?? null;
              const total = unit != null ? Number(r.quantity || 0) * unit : null;
              const s = (r.status || "").toLowerCase();
              const canConfirm = s === "pending";
              const canDeliver = s === "confirmed";
              const canChangeEta = s === "confirmed";
              const canCancel = s === "pending";

              const btnBase = "rounded-lg px-3 text-sm font-medium border w-full h-10";
              return (
                <div key={r._id} className="rounded-2xl border bg-white p-4 shadow-sm" style={{borderColor:BORDER}}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm text-gray-500">{r.material?.materialId} • {r.material?.category}</div>
                      <div className="text-base font-semibold">{r.material?.name}</div>
                    </div>
                    <StatusPill value={r.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-sm mt-3">
                    <Info label="Qty" value={r.quantity} />
                    <Info label="Need by" value={fmtDate(r.needDate)} />
                    <Info label="ETA" value={fmtDate(r.supplierEtaDate)} />
                    <Info label="Unit price" value={unit != null ? fmtLKR(unit) : "—"} />
                    <Info label="Total" value={total != null ? fmtLKR(total) : "—"} />
                  </div>

                  <div className="mt-3">
                    <Link
                      className={btnBase}
                      style={{borderColor:TINTS.viewBrd, background:TINTS.viewBg, color:TINTS.viewText}}
                      to={`/supplier/supply-orders/${r._id}`}
                    >
                      View
                    </Link>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button className={btnBase} style={{ background: canConfirm ? NAVY : TINTS.ash, color: canConfirm ? "#fff" : TINTS.ashText, borderColor: canConfirm ? NAVY : BORDER }} onClick={() => setConfirmModal({
                      open: true, order: r,
                      eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : ""),
                      paymentMode: r.paymentMode || "advance",
                      advancePercent: r.advancePercent || 50,
                      minDate: toISODate(getPlacedDate(r)),
                      maxDate: toISODate(r.needDate || r.needBy),
                    })} disabled={!canConfirm}>Confirm</button>

                    <button className={btnBase} style={{ background: canDeliver ? INDIGO : TINTS.ash, color: canDeliver ? "#fff" : TINTS.ashText, borderColor: canDeliver ? INDIGO : BORDER }} onClick={() => doDeliver(r)} disabled={!canDeliver}>Deliver</button>

                    <button className={btnBase} style={{ background:"#fff", color:"#111827", borderColor: canChangeEta ? NAVY : BORDER, opacity: canChangeEta ? 1 : 0.6 }} onClick={() => setEtaModal({
                      open: true, order: r,
                      eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : ""),
                      minDate: toISODate(getPlacedDate(r)),
                      maxDate: toISODate(r.needDate || r.needBy),
                    })} disabled={!canChangeEta}>Change ETA</button>

                    <button className={btnBase} style={{ background:TINTS.cancelBg, color:TINTS.cancelTx, borderColor:TINTS.cancelBr, opacity: canCancel ? 1 : 0.6 }} onClick={() => doCancel(r)} disabled={!canCancel}>Cancel</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirm modal */}
      {confirmModal.open && (
        <Modal
          onClose={() => setConfirmModal({ open:false, order:null, eta:"", paymentMode:"advance", advancePercent:50 })}
          title="Confirm order"
        >
          <div className="space-y-3">
            <div>
              <label className="text-xs block mb-1">Promised delivery date (ETA)</label>
              <input
                type="date"
                className="input input-bordered w-full rounded-xl"
                style={{borderColor:BORDER}}
                min={confirmModal.minDate || toISODate(new Date())}
                max={confirmModal.maxDate || undefined}
                value={confirmModal.eta}
                onChange={(e)=>setConfirmModal(s=>({...s, eta:e.target.value}))}
              />
              {confirmModal.minDate && confirmModal.maxDate && (
                <div className="text-[11px] text-gray-500 mt-1">
                  Allowed: {confirmModal.minDate} → {confirmModal.maxDate}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs block mb-1">Payment mode</label>
              <select className="select select-bordered w-full rounded-xl" style={{borderColor:BORDER}}
                      value={confirmModal.paymentMode} onChange={(e)=>setConfirmModal(s=>({...s, paymentMode:e.target.value}))}>
                <option value="advance">Advance ({confirmModal.advancePercent || 50}%)</option>
                <option value="full">Full (up-front)</option>
              </select>
            </div>

            {confirmModal.paymentMode === "advance" && (
              <div>
                <label className="text-xs block mb-1">Advance percent</label>
                <input type="number" min="1" max="100" className="input input-bordered w-full rounded-xl" style={{borderColor:BORDER}}
                       value={confirmModal.advancePercent} onChange={(e)=>setConfirmModal(s=>({...s, advancePercent:e.target.value}))}/>
              </div>
            )}

            <div className="mt-2 flex flex-col sm:flex-row justify-end gap-2">
              <button className="btn" onClick={() => setConfirmModal({ open:false, order:null, eta:"", paymentMode:"advance", advancePercent:50 })}>Cancel</button>
              <button
                className="btn btn-primary"
                style={{background:NAVY, borderColor:NAVY}}
                disabled={!confirmModal.eta}
                onClick={doConfirm}
                title="Confirm order"
              >
                Confirm
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Change ETA modal */}
      {etaModal.open && (
        <Modal onClose={() => setEtaModal({ open:false, order:null, eta:"" })} title="Change delivery date">
          <div className="space-y-3">
            <input
              type="date"
              className="input input-bordered w-full rounded-xl"
              style={{borderColor:BORDER}}
              min={etaModal.minDate || toISODate(new Date())}
              max={etaModal.maxDate || undefined}
              value={etaModal.eta}
              onChange={(e)=>setEtaModal(s=>({...s, eta:e.target.value}))}
            />
            {etaModal.minDate && etaModal.maxDate && (
              <div className="text-[11px] text-gray-500">
                Allowed: {etaModal.minDate} → {etaModal.maxDate}
              </div>
            )}
            <div className="mt-2 flex justify-end gap-2">
              <button className="btn" onClick={() => setEtaModal({ open:false, order:null, eta:"" })}>Cancel</button>
              <button className="btn btn-primary" style={{background:NAVY}} onClick={() => doChangeEta(etaModal.order, etaModal.eta)} disabled={!etaModal.eta}>Update</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
