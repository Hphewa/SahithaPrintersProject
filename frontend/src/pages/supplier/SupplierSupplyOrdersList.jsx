// frontend/src/pages/supplier/SupplierSupplyOrdersList.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listMySupplyOrders,
  supplierUpdateSupplyOrderStatus,
  supplierVerifySupplyPayment,
  API_BASE,
} from "../../services/api";
import { Link } from "react-router-dom";

function formatDate(d) { if (!d) return "-"; try { return new Date(d).toLocaleDateString(); } catch { return "-"; } }
function fmtLKR(n) { return typeof n === "number" && isFinite(n) ? new Intl.NumberFormat("en-LK",{style:"currency",currency:"LKR"}).format(n) : "-"; }

// Normalize relative URLs to absolute (e.g., "/uploads/...") using API_BASE
function absUrl(u) {
  if (!u) return null;
  try { return new URL(u).href; } catch { return `${API_BASE.replace(/\/$/, "")}${u.startsWith("/") ? "" : "/"}${u}`; }
}

export default function SupplierSupplyOrdersList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");

  // Confirm modal (with unitPrice + paymentMode + ETA)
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

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return rows;
    return rows.filter(r =>
      [ r.material?.materialId, r.material?.name, r.material?.category, r.status, r.orderedBy?.usermail ]
        .filter(Boolean).some(x => String(x).toLowerCase().includes(t))
    );
  }, [rows, q]);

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
  async function doDeliver(order) {
    await supplierUpdateSupplyOrderStatus(order._id, { status: "delivered" });
    await load();
  }
  async function doCancel(order) {
    await supplierUpdateSupplyOrderStatus(order._id, { status: "cancelled" });
    await load();
  }
  async function doChangeEta(order, eta) {
    await supplierUpdateSupplyOrderStatus(order._id, { etaDate: eta });
    setEtaModal({ open: false, order: null, eta: "" });
    await load();
  }

  // simple verify/reject — does NOT open the receipt
  async function verify(kind, order, ok = true) {
    const label = kind === "advance" ? "advance" : "final";
    const msg = ok ? `Mark ${label} payment as VERIFIED?` : `Mark ${label} payment as NOT verified?`;
    if (!window.confirm(msg)) return;
    await supplierVerifySupplyPayment(order._id, kind, ok);
    await load();
  }

  return (
    <div className="max-w-6xl mx-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-semibold">My Supply Orders</h1>
        <p className="text-sm opacity-70">Only orders addressed to your supplier account.</p>
        </div>
        <Link className="btn btn-ghost" to="/supplier">Back to dashboard</Link>
      </div>

      <div className="mb-3 flex items-center gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by material, status, manager email…"
          className="w-full border rounded p-2"
        />
      </div>

      {err && <div className="text-red-600 mb-3">{err}</div>}
      {loading ? (
        <div className="p-6">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="p-6 text-sm text-gray-600 bg-gray-50 rounded">No orders found.</div>
      ) : (
        <div className="overflow-auto rounded border">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr className="text-left">
                <th className="px-3 py-2">Material</th>
                <th className="px-3 py-2">Qty</th>
                <th className="px-3 py-2">Need by</th>
                <th className="px-3 py-2">Price</th>
                <th className="px-3 py-2">Payment</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 w-[34rem] text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const canConfirm  = r.status === "pending";
                const canDeliver  = r.status === "confirmed";
                const canCancel   = r.status === "pending";
                const canEditEta  = r.status === "confirmed";

                const unit = r.unitPrice ?? r.initialUnitPrice ?? null;
                const total = unit != null ? Number(r.quantity || 0) * unit : null;

                const adv = r.advancePayment;
                const fin = r.finalPayment;

                return (
                  <tr key={r._id} className="border-t">
                    <td className="px-3 py-2">
                      <div className="font-medium">{r.material?.name}</div>
                      <div className="text-xs text-gray-500">{r.material?.materialId} • {r.material?.category}</div>
                    </td>
                    <td className="px-3 py-2">{r.quantity}</td>
                    <td className="px-3 py-2">{formatDate(r.needDate)}</td>
                    <td className="px-3 py-2">
                      <div>{unit != null ? fmtLKR(unit) : "-"}</div>
                      <div className="text-xs text-gray-500">{total != null ? <>Total {fmtLKR(total)}</> : "-"}</div>
                    </td>

                    {/* PAYMENT CELL */}
                    <td className="px-3 py-2">
                      <div className="text-xs">
                        Mode: <b>{r.paymentMode || "advance"}</b>
                        {r.paymentMode === "advance" ? <> ({r.advancePercent || 50}%)</> : null}
                      </div>

                      {/* Advance */}
                      <div className="text-xs mt-1">
                        Advance:&nbsp;
                        {adv?.amount != null ? <b>{fmtLKR(adv.amount)}</b> : "—"}
                        {adv?.receipt?.url ? (
                          <a
                            className="link ml-2"
                            href={absUrl(adv.receipt.url)}
                            target="_blank"
                            rel="noreferrer"
                            title={adv?.receipt?.originalname || "Advance receipt"}
                          >
                            View receipt
                          </a>
                        ) : null}
                        {adv?.verified ? (
                          <span className="ml-2 text-green-700">(verified)</span>
                        ) : adv?.amount != null ? (
                          <>
                            <button
                              className="btn btn-ghost btn-xs ml-2"
                              onClick={() => verify("advance", r, true)}
                              title="Mark as verified"
                            >
                              Verify
                            </button>
                            <button
                              className="btn btn-ghost btn-xs ml-1"
                              onClick={() => verify("advance", r, false)}
                              title="Mark as not verified"
                            >
                              Reject
                            </button>
                          </>
                        ) : null}
                      </div>

                      {/* Final */}
                      <div className="text-xs mt-1">
                        Final:&nbsp;
                        {fin?.amount != null ? <b>{fmtLKR(fin.amount)}</b> : "—"}
                        {fin?.receipt?.url ? (
                          <a
                            className="link ml-2"
                            href={absUrl(fin.receipt.url)}
                            target="_blank"
                            rel="noreferrer"
                            title={fin?.receipt?.originalname || "Final receipt"}
                          >
                            View receipt
                          </a>
                        ) : null}
                        {fin?.verified ? (
                          <span className="ml-2 text-green-700">(verified)</span>
                        ) : fin?.amount != null ? (
                          <>
                            <button
                              className="btn btn-ghost btn-xs ml-2"
                              onClick={() => verify("final", r, true)}
                              title="Mark as verified"
                            >
                              Verify
                            </button>
                            <button
                              className="btn btn-ghost btn-xs ml-1"
                              onClick={() => verify("final", r, false)}
                              title="Mark as not verified"
                            >
                              Reject
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>

                    <td className="px-3 py-2">
                      <div className="flex flex-col gap-1">
                        <span className="inline-flex w-fit items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                          {r.status}
                        </span>
                        <span className="text-xs text-gray-600">
                          ETA: {formatDate(r.supplierEtaDate)}
                          {r.supplierEtaUpdatedAt ? (
                            <span className="opacity-60"> (updated {formatDate(r.supplierEtaUpdatedAt)})</span>
                          ) : null}
                        </span>
                      </div>
                    </td>

                    <td className="px-3 py-2">
                      <div className="flex gap-2 justify-end flex-wrap">
                        {/* NEW: View detail */}
                        <Link className="btn btn-xs btn-outline" to={`/supplier/supply-orders/${r._id}`}>
                          View
                        </Link>

                        <button
                          className="btn btn-xs"
                          onClick={() => setConfirmModal({
                            open: true, order: r,
                            eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : ""),
                            unitPrice: r.unitPrice ?? r.initialUnitPrice ?? "",
                            paymentMode: r.paymentMode || "advance",
                            advancePercent: r.advancePercent || 50,
                          })}
                          disabled={!canConfirm}
                        >
                          Confirm + terms
                        </button>

                        <button
                          className="btn btn-xs btn-outline"
                          onClick={() => doDeliver(r)}
                          disabled={!canDeliver}
                          title={canDeliver ? "" : "Only after you confirm"}
                        >
                          Mark delivered
                        </button>

                        <button
                          className="btn btn-xs btn-error"
                          onClick={() => doCancel(r)}
                          disabled={!canCancel}
                        >
                          Cancel
                        </button>

                        {canEditEta && (
                          <button
                            className="btn btn-xs btn-ghost"
                            onClick={() => setEtaModal({
                              open: true, order: r,
                              eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : "")
                            })}
                            title="Change promised delivery date"
                          >
                            Change ETA
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Confirm modal: price + payment mode + ETA */}
      {confirmModal.open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-4">
            <h3 className="text-lg font-semibold mb-3">Confirm order</h3>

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
              className="input input-bordered w-full mb-3"
              value={confirmModal.unitPrice}
              onChange={(e) => setConfirmModal(s => ({ ...s, unitPrice: e.target.value }))}
            />

            <label className="text-xs block mb-1">Payment mode</label>
            <select
              className="select select-bordered w-full"
              value={confirmModal.paymentMode}
              onChange={(e) => setConfirmModal(s => ({ ...s, paymentMode: e.target.value }))}
            >
              <option value="advance">Advance (50% by default)</option>
              <option value="full">Request full amount up-front</option>
            </select>

            {confirmModal.paymentMode === "advance" && (
              <div className="mt-3">
                <label className="text-xs block mb-1">Advance percent</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  className="input input-bordered w-full"
                  value={confirmModal.advancePercent}
                  onChange={(e) => setConfirmModal(s => ({ ...s, advancePercent: e.target.value }))}
                />
              </div>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setConfirmModal({ open:false, order:null, eta:"", unitPrice:"", paymentMode:"advance", advancePercent:50 })}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={!confirmModal.eta || confirmModal.unitPrice === ""} onClick={doConfirm}>
                Confirm with terms
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change ETA modal */}
      {etaModal.open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-4">
            <h3 className="text-lg font-semibold mb-3">Change delivery date</h3>
            <input
              type="date"
              className="input input-bordered w-full"
              value={etaModal.eta}
              onChange={(e) => setEtaModal(s => ({ ...s, eta: e.target.value }))}
            />
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setEtaModal({ open:false, order:null, eta:"" })}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={() => doChangeEta(etaModal.order, etaModal.eta)} disabled={!etaModal.eta}>
                Update ETA
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
