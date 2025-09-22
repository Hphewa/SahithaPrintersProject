// frontend/src/pages/supplier/SupplierSupplyOrdersList.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listMySupplyOrders,
  supplierUpdateSupplyOrderStatus,
  supplierVerifySupplyPayment,
  API_BASE,
} from "../../services/api";
import { Link } from "react-router-dom";

/* ───────── helpers ───────── */
function formatDate(d) { if (!d) return "-"; try { return new Date(d).toLocaleDateString(); } catch { return "-"; } }
function fmtLKR(n) { return typeof n === "number" && isFinite(n) ? new Intl.NumberFormat("en-LK",{style:"currency",currency:"LKR"}).format(n) : "-"; }
function absUrl(u){ if(!u) return null; try{ return new URL(u).href; }catch{ return `${API_BASE.replace(/\/$/,"")}${u.startsWith("/")?"":"/"}${u}`; } }

const NAVY = "#0B2A6B";
const BG   = "#F3F5F8";

/* tiny UI atoms */
const STATUS_STYLE = {
  pending:   "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  confirmed: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
  delivered: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  received:  "bg-gray-100 text-gray-700 ring-1 ring-gray-200",
  cancelled: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  default:   "bg-gray-100 text-gray-700",
};
function StatusPill({ value }) {
  const cls = STATUS_STYLE[value] || STATUS_STYLE.default;
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${cls}`}>{value || "-"}</span>;
}
function Tag({ tone="gray", children, title="" }) {
  const tones = {
    gray:   "bg-gray-100 text-gray-700 ring-1 ring-gray-200",
    amber:  "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    green:  "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    blue:   "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
    red:    "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${tones[tone]}`} title={title}>
      {children}
    </span>
  );
}
function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: 7 }).map((_, i) => (
        <td key={i} className="px-3 py-4">
          <div className="h-3 w-28 bg-gray-200 rounded" />
        </td>
      ))}
    </tr>
  );
}

/* derive ONE simple payment chip from raw fields */
function computePaymentBadge(row) {
  const adv = row?.advancePayment;
  const fin = row?.finalPayment;
  const mode = row?.paymentMode || "advance";

  if (mode === "full") {
    if (!fin?.amount) return { label: "Awaiting full payment", tone: "gray" };
    if (fin?.amount && !fin?.verified) return { label: "Full payment pending", tone: "amber" };
    return { label: "Paid (verified)", tone: "green" };
  }

  // advance mode
  if (!adv?.amount) return { label: "Awaiting advance", tone: "gray" };
  if (adv?.amount && !adv?.verified) return { label: "Advance pending", tone: "amber" };

  // advance verified
  if (!fin?.amount) return { label: "Awaiting final", tone: "blue" };
  if (fin?.amount && !fin?.verified) return { label: "Final pending", tone: "amber" };
  return { label: "All payments verified", tone: "green" };
}

/* ───────── component ───────── */
export default function SupplierSupplyOrdersList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");

  const [statusFilter, setStatusFilter] = useState("all");

  // Confirm + ETA modals
  const [confirmModal, setConfirmModal] = useState({
    open: false, order: null, eta: "", unitPrice: "", paymentMode: "advance", advancePercent: 50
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
    const s = { total: rows.length, pending: 0, confirmed: 0, delivered: 0, cancelled: 0 };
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

  async function doConfirm() {
    const o = confirmModal.order;
    const payload = {
      status: "confirmed",
      etaDate: confirmModal.eta,
      unitPrice: Number(confirmModal.unitPrice),
      paymentMode: confirmModal.paymentMode,
      advancePercent: Number(confirmModal.advancePercent || 50),
    };
    await supplierUpdateSupplyOrderStatus(o._id, payload);
    setConfirmModal({ open: false, order: null, eta: "", unitPrice: "", paymentMode: "advance", advancePercent: 50 });
    await load();
  }
  async function doDeliver(order) { await supplierUpdateSupplyOrderStatus(order._id, { status: "delivered" }); await load(); }
  async function doCancel(order)  { await supplierUpdateSupplyOrderStatus(order._id, { status: "cancelled" }); await load(); }
  async function doChangeEta(order, eta) {
    await supplierUpdateSupplyOrderStatus(order._id, { etaDate: eta });
    setEtaModal({ open: false, order: null, eta: "" });
    await load();
  }

  // quick verify helper (kept for parity; not surfaced prominently)
  async function verify(kind, order, ok = true) {
    const label = kind === "advance" ? "advance" : "final";
    const msg = ok ? `Mark ${label} payment as VERIFIED?` : `Mark ${label} payment as NOT verified?`;
    if (!window.confirm(msg)) return;
    await supplierVerifySupplyPayment(order._id, kind, ok);
    await load();
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6" style={{ backgroundColor: BG }}>
      {/* header */}
      <div className="flex items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold" style={{ color: NAVY }}>My Supply Orders</h1>
          <p className="text-sm text-gray-600">Clean overview. Open an order to see full details & payments.</p>
        </div>
        <Link className="btn btn-ghost" to="/supplier">Back to dashboard</Link>
      </div>

      {/* stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
        <StatCard label="Total" value={stats.total} />
        <StatCard label="Pending" value={stats.pending} tone="amber" />
        <StatCard label="Confirmed" value={stats.confirmed} tone="blue" />
        <StatCard label="Delivered" value={stats.delivered} tone="emerald" />
        <StatCard label="Cancelled" value={stats.cancelled} tone="rose" />
      </div>

      {/* toolbar */}
      <div className="bg-white border rounded-2xl p-3 md:p-4 mb-4 shadow-sm">
        <div className="flex flex-col md:flex-row gap-3 md:items-center">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by material, status, or manager email…"
            className="input input-bordered w-full"
          />
          <div className="flex gap-2 md:ml-auto">
            <select className="select select-bordered" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {err && <div className="alert alert-error mb-3 text-sm">{err}</div>}

      {/* mobile cards */}
      {!loading && filtered.length > 0 && (
        <div className="grid gap-3 md:hidden">
          {filtered.map((r) => {
            const unit  = r.unitPrice ?? r.initialUnitPrice ?? null;
            const total = unit != null ? Number(r.quantity || 0) * unit : null;
            const { label, tone } = computePaymentBadge(r);
            const isPending   = r.status === "pending";
            const isConfirmed = r.status === "confirmed";
            return (
              <div key={r._id} className="rounded-2xl border bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm text-gray-500">{r.material?.materialId} • {r.material?.category}</div>
                    <div className="text-base font-semibold">{r.material?.name}</div>
                  </div>
                  <StatusPill value={r.status} />
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm mt-3">
                  <Info label="Qty" value={r.quantity} />
                  <Info label="Need by" value={formatDate(r.needDate)} />
                  <Info label="ETA" value={formatDate(r.supplierEtaDate)} />
                  <Info label="Unit price" value={unit != null ? fmtLKR(unit) : "-"} />
                  <Info label="Total" value={total != null ? fmtLKR(total) : "-"} />
                  <div className="bg-gray-50 rounded-lg px-3 py-2">
                    <div className="text-[11px] text-gray-500">Payment</div>
                    <div className="mt-0.5"><Tag tone={tone}>{label}</Tag></div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 justify-end">
                  <Link className="btn btn-sm btn-outline" to={`/supplier/supply-orders/${r._id}`}>View</Link>
                  <button className="btn btn-sm" style={{ backgroundColor: NAVY, color: "#fff", borderColor: NAVY }} onClick={() => setConfirmModal({
                    open: true, order: r,
                    eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : ""),
                    unitPrice: r.unitPrice ?? r.initialUnitPrice ?? "",
                    paymentMode: r.paymentMode || "advance",
                    advancePercent: r.advancePercent || 50,
                  })} disabled={!isPending}>Confirm</button>
                  <button className="btn btn-sm btn-outline" onClick={() => doDeliver(r)} disabled={!isConfirmed}>Deliver</button>
                  <button className="btn btn-sm btn-outline" onClick={() => setEtaModal({ open: true, order: r, eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : "") })} disabled={!isConfirmed}>Change ETA</button>
                  <button className="btn btn-sm btn-error" onClick={() => doCancel(r)} disabled={!isPending}>Cancel</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* desktop table */}
      <div className="hidden md:block overflow-auto rounded-2xl border bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="sticky top-0 bg-gray-50 z-10">
            <tr className="text-left">
              <th className="px-4 py-3">Material</th>
              <th className="px-4 py-3">Qty</th>
              <th className="px-4 py-3">Need by</th>
              <th className="px-4 py-3">ETA</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3 w-[28rem]" align="right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <>
                <SkeletonRow /><SkeletonRow /><SkeletonRow />
              </>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8"><EmptyState onReload={load} /></td></tr>
            ) : (
              filtered.map((r) => {
                const unit  = r.unitPrice ?? r.initialUnitPrice ?? null;
                const total = unit != null ? Number(r.quantity || 0) * unit : null;
                const { label, tone } = computePaymentBadge(r);
                const isPending   = r.status === "pending";
                const isConfirmed = r.status === "confirmed";
                return (
                  <tr key={r._id} className="border-t hover:bg-gray-50/60">
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{r.material?.name || "-"}</div>
                      <div className="text-xs text-gray-500">{r.material?.materialId} • {r.material?.category}</div>
                    </td>
                    <td className="px-4 py-3">{r.quantity}</td>
                    <td className="px-4 py-3">{formatDate(r.needDate)}</td>
                    <td className="px-4 py-3">{formatDate(r.supplierEtaDate)}</td>
                    <td className="px-4 py-3">
                      <div>{unit != null ? fmtLKR(unit) : "-"}</div>
                      <div className="text-xs text-gray-500">{total != null ? <>Total {fmtLKR(total)}</> : "-"}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Tag tone={tone}>{label}</Tag>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 justify-end flex-wrap">
                        <Link className="btn btn-sm btn-outline" to={`/supplier/supply-orders/${r._id}`}>View</Link>
                        <button
                          className="btn btn-sm"
                          style={{ backgroundColor: NAVY, color: "#fff", borderColor: NAVY }}
                          onClick={() => setConfirmModal({
                            open: true, order: r,
                            eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : ""),
                            unitPrice: r.unitPrice ?? r.initialUnitPrice ?? "",
                            paymentMode: r.paymentMode || "advance",
                            advancePercent: r.advancePercent || 50,
                          })}
                          disabled={!isPending}
                          title={isPending ? "Confirm terms & ETA" : "Only for pending orders"}
                        >
                          Confirm
                        </button>
                        <button className="btn btn-sm btn-outline" onClick={() => doDeliver(r)} disabled={!isConfirmed}>Deliver</button>
                        <button className="btn btn-sm btn-outline" onClick={() => setEtaModal({ open: true, order: r, eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : "") })} disabled={!isConfirmed}>Change ETA</button>
                        <button className="btn btn-sm btn-error" onClick={() => doCancel(r)} disabled={!isPending}>Cancel</button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* mobile empty state */}
      {!loading && filtered.length === 0 && (
        <div className="md:hidden"><EmptyState onReload={load} /></div>
      )}

      {/* Confirm modal */}
      {confirmModal.open && (
        <Modal
          onClose={() => setConfirmModal({ open:false, order:null, eta:"", unitPrice:"", paymentMode:"advance", advancePercent:50 })}
          title="Confirm order"
        >
          <label className="text-xs block mb-1">Promised delivery date (ETA)</label>
          <input type="date" className="input input-bordered w-full mb-3" value={confirmModal.eta}
            onChange={(e) => setConfirmModal(s => ({ ...s, eta: e.target.value }))} />

          <label className="text-xs block mb-1">Unit price</label>
          <input type="number" min="0" className="input input-bordered w-full mb-3" value={confirmModal.unitPrice}
            onChange={(e) => setConfirmModal(s => ({ ...s, unitPrice: e.target.value }))} />

          <label className="text-xs block mb-1">Payment mode</label>
          <select className="select select-bordered w-full" value={confirmModal.paymentMode}
            onChange={(e) => setConfirmModal(s => ({ ...s, paymentMode: e.target.value }))}>
            <option value="advance">Advance (default {confirmModal.advancePercent || 50}%)</option>
            <option value="full">Request full amount up-front</option>
          </select>

          {confirmModal.paymentMode === "advance" && (
            <div className="mt-3">
              <label className="text-xs block mb-1">Advance percent</label>
              <input type="number" min="1" max="100" className="input input-bordered w-full"
                value={confirmModal.advancePercent}
                onChange={(e) => setConfirmModal(s => ({ ...s, advancePercent: e.target.value }))} />
            </div>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setConfirmModal({ open:false, order:null, eta:"", unitPrice:"", paymentMode:"advance", advancePercent:50 })}>Cancel</button>
            <button className="btn btn-primary" disabled={!confirmModal.eta || confirmModal.unitPrice === ""} onClick={doConfirm}>Confirm</button>
          </div>
        </Modal>
      )}

      {/* Change ETA modal */}
      {etaModal.open && (
        <Modal onClose={() => setEtaModal({ open:false, order:null, eta:"" })} title="Change delivery date">
          <input type="date" className="input input-bordered w-full"
            value={etaModal.eta} onChange={(e) => setEtaModal(s => ({ ...s, eta: e.target.value }))} />
          <div className="mt-4 flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setEtaModal({ open:false, order:null, eta:"" })}>Cancel</button>
            <button className="btn btn-primary" onClick={() => doChangeEta(etaModal.order, etaModal.eta)} disabled={!etaModal.eta}>Update</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ───────── subcomponents ───────── */
function StatCard({ label, value, tone }) {
  const color = {
    amber:   "bg-amber-50 text-amber-800 border-amber-200",
    blue:    "bg-blue-50 text-blue-800 border-blue-200",
    emerald: "bg-emerald-50 text-emerald-800 border-emerald-200",
    rose:    "bg-rose-50 text-rose-800 border-rose-200",
  }[tone] || "bg-white text-gray-800 border-gray-200";
  return (
    <div className={`rounded-2xl border p-3 md:p-4 shadow-sm ${color}`}>
      <div className="text-xs opacity-70">{label}</div>
      <div className="text-2xl font-bold">{value ?? 0}</div>
    </div>
  );
}
function EmptyState({ onReload }) {
  return (
    <div className="flex flex-col items-center justify-center text-center p-8">
      <div className="w-20 h-20 rounded-full bg-gray-100 grid place-items-center mb-3">
        <span className="text-2xl">📦</span>
      </div>
      <h3 className="text-lg font-semibold">No orders found</h3>
      <p className="text-sm text-gray-600">Try adjusting search or refresh.</p>
      <button className="btn btn-sm mt-3" onClick={onReload}>Reload</button>
    </div>
  );
}
function Modal({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full">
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
function Info({ label, value }) {
  return (
    <div className="bg-gray-50 rounded-lg px-3 py-2">
      <div className="text-[11px] text-gray-500">{label}</div>
      <div className="font-medium">{value ?? "-"}</div>
    </div>
  );
}
