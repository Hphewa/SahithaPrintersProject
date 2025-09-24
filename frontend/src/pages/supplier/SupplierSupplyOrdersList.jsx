// frontend/src/pages/supplier/SupplierSupplyOrdersList.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listMySupplyOrders,
  supplierUpdateSupplyOrderStatus,
  API_BASE,
} from "../../services/api";
import { Link } from "react-router-dom";

/* ───────── helpers ───────── */
function formatDate(d) { if (!d) return "-"; try { return new Date(d).toLocaleDateString(); } catch { return "-"; } }
function fmtLKR(n) { return typeof n === "number" && isFinite(n) ? new Intl.NumberFormat("en-LK",{style:"currency",currency:"LKR"}).format(n) : "-"; }
function absUrl(u){ if(!u) return null; try{ return new URL(u).href; }catch{ return `${API_BASE.replace(/\/$/,"")}${u.startsWith("/")?"":"/"}${u}`; } }

const NAVY = "#0B2A6B";
const BG   = "#F3F5F8";

/* ───────── tiny UI atoms ───────── */
const STATUS_STYLE = {
  pending:   "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  confirmed: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
  delivered: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  received:  "bg-violet-50 text-violet-700 ring-1 ring-violet-200",
  cancelled: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  default:   "bg-gray-100 text-gray-700 ring-1 ring-gray-200",
};
function StatusPill({ value }) {
  const cls = STATUS_STYLE[value] || STATUS_STYLE.default;
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${cls}`}>{value || "-"}</span>;
}
function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: 8 }).map((_, i) => (
        <td key={i} className="px-3 py-4">
          <div className="h-3 w-24 bg-gray-200 rounded" />
        </td>
      ))}
    </tr>
  );
}

/* compact, consistent button styles */
function ActionButton({ children, onClick, disabled, variant="outline", title }) {
  const base = "h-8 px-2 rounded-lg text-xs font-medium border transition inline-flex items-center justify-center whitespace-nowrap";
  const styles = {
    primary: `bg-[${NAVY}] text-white border-[${NAVY}] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed`,
    outline: "bg-white text-gray-800 border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed",
    ghost:   "bg-white text-gray-800 border-transparent hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed",
    danger:  "bg-white text-rose-700 border-rose-300 hover:bg-rose-50 disabled:opacity-50 disabled:cursor-not-allowed",
  };
  return (
    <button className={`${base} ${styles[variant]}`} onClick={onClick} disabled={disabled} title={title}>
      {children}
    </button>
  );
}
function LinkButton({ to, children, title }) {
  return (
    <Link
      to={to}
      title={title}
      className="h-8 px-2 rounded-lg text-xs font-medium border bg-white text-gray-800 border-gray-300 hover:bg-gray-50 inline-flex items-center justify-center"
    >
      {children}
    </Link>
  );
}

/* ───────── component ───────── */
export default function SupplierSupplyOrdersList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [confirmModal, setConfirmModal] = useState({ open: false, order: null, eta: "", unitPrice: "" });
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
    const s = { total: rows.length, pending: 0, confirmed: 0, delivered: 0, received: 0, cancelled: 0 };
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
      unitPrice: confirmModal.unitPrice === "" ? undefined : Number(confirmModal.unitPrice),
    };
    await supplierUpdateSupplyOrderStatus(o._id, payload);
    setConfirmModal({ open: false, order: null, eta: "", unitPrice: "" });
    await load();
  }
  async function doDeliver(order) { await supplierUpdateSupplyOrderStatus(order._id, { status: "delivered" }); await load(); }
  async function doCancel(order)  { await supplierUpdateSupplyOrderStatus(order._id, { status: "cancelled" }); await load(); }
  async function doChangeEta(order, eta) {
    await supplierUpdateSupplyOrderStatus(order._id, { etaDate: eta });
    setEtaModal({ open: false, order: null, eta: "" });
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
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-5">
        <StatCard label="Total" value={stats.total} />
        <StatCard label="Pending" value={stats.pending} tone="amber" />
        <StatCard label="Confirmed" value={stats.confirmed} tone="blue" />
        <StatCard label="Delivered" value={stats.delivered} tone="emerald" />
        <StatCard label="Received" value={stats.received} tone="violet" />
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
              <option value="received">Received</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {err && <div className="alert alert-error mb-3 text-sm">{err}</div>}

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
              <th className="px-4 py-3">Status</th>
              {/* NEW: dedicated View column */}
              <th className="px-4 py-3 w-[86px]" align="center">View</th>
              {/* Actions column only for Confirm/Change ETA/Cancel/Deliver */}
              <th className="px-4 py-3 w-[360px]" align="right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <>
                <SkeletonRow /><SkeletonRow /><SkeletonRow />
              </>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-8"><EmptyState onReload={load} /></td></tr>
            ) : (
              filtered.map((r) => {
                const unit  = r.unitPrice ?? r.initialUnitPrice ?? null;
                const total = unit != null ? Number(r.quantity || 0) * unit : null;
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
                    <td className="px-4 py-3"><StatusPill value={r.status} /></td>

                    {/* NEW: slim "View" column */}
                    <td className="px-4 py-3">
                      <div className="flex justify-center">
                        <LinkButton to={`/supplier/supply-orders/${r._id}`} title="Open details">View</LinkButton>
                      </div>
                    </td>

                    {/* NEW: compact 2×2 grid for 4 actions */}
                    <td className="px-4 py-3">
                      <div className="ml-auto max-w-[360px]">
                        <div className="bg-gray-50/70 border rounded-xl p-1.5">
                          <div className="grid grid-cols-2 gap-1.5">
                            <ActionButton
                              variant="primary"
                              onClick={() => setConfirmModal({
                                open: true, order: r,
                                eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : ""),
                                unitPrice: r.unitPrice ?? r.initialUnitPrice ?? "",
                              })}
                              disabled={!isPending}
                              title={isPending ? "Confirm terms & ETA" : "Already confirmed"}
                            >
                              {isPending ? "Confirm" : "Confirmed"}
                            </ActionButton>

                            <ActionButton
                              onClick={() => setEtaModal({ open: true, order: r, eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : "") })}
                              disabled={!isConfirmed}
                              title={isConfirmed ? "Update ETA" : "Enable after confirmation"}
                            >
                              Change ETA
                            </ActionButton>

                            <ActionButton
                              variant="danger"
                              onClick={() => doCancel(r)}
                              disabled={!isPending}
                              title={isPending ? "Cancel order" : "Cannot cancel after confirmation"}
                            >
                              Cancel
                            </ActionButton>

                            <ActionButton
                              onClick={() => doDeliver(r)}
                              disabled={!isConfirmed}
                              title={isConfirmed ? "Mark as delivered" : "Enable after confirmation"}
                            >
                              Deliver
                            </ActionButton>
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* mobile cards unchanged */}
      {!loading && filtered.length === 0 && (
        <div className="md:hidden"><EmptyState onReload={load} /></div>
      )}

      {/* Confirm modal */}
      {confirmModal.open && (
        <Modal
          onClose={() => setConfirmModal({ open:false, order:null, eta:"", unitPrice:"" })}
          title="Confirm order"
        >
          <label className="text-xs block mb-1">Promised delivery date (ETA)</label>
          <input
            type="date"
            className="input input-bordered w-full mb-3"
            value={confirmModal.eta}
            onChange={(e) => setConfirmModal(s => ({ ...s, eta: e.target.value }))}
          />

          <label className="text-xs block mb-1">Unit price</label>
          <input
            type="number"
            min="0"
            className="input input-bordered w-full"
            value={confirmModal.unitPrice}
            onChange={(e) => setConfirmModal(s => ({ ...s, unitPrice: e.target.value }))}
          />

          <div className="mt-4 flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setConfirmModal({ open:false, order:null, eta:"", unitPrice:"" })}>Close</button>
            <button className="btn btn-primary" disabled={!confirmModal.eta} onClick={doConfirm}>Confirm</button>
          </div>
        </Modal>
      )}

      {/* Change ETA modal */}
      {etaModal.open && (
        <Modal onClose={() => setEtaModal({ open:false, order:null, eta:"" })} title="Change delivery date">
          <input
            type="date"
            className="input input-bordered w-full"
            value={etaModal.eta}
            onChange={(e) => setEtaModal(s => ({ ...s, eta: e.target.value }))}
          />
          <div className="mt-4 flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setEtaModal({ open:false, order:null, eta:"" })}>Close</button>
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
    violet:  "bg-violet-50 text-violet-800 border-violet-200",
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
