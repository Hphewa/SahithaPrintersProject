// frontend/src/pages/supplier/SupplierSupplyOrdersList.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { listMySupplyOrders, supplierUpdateSupplyOrderStatus } from "../../services/api";
import { Link } from "react-router-dom";

function formatDate(d) {
  if (!d) return "-";
  try { return new Date(d).toLocaleDateString(); } catch { return "-"; }
}

export default function SupplierSupplyOrdersList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");

  // ETA modals
  const [confirmModal, setConfirmModal] = useState({ open: false, order: null, eta: "" });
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
      [
        r.material?.materialId, r.material?.name, r.material?.category,
        r.status, r.orderedBy?.usermail
      ].filter(Boolean).some(x => String(x).toLowerCase().includes(t))
    );
  }, [rows, q]);

  async function doConfirm(order, eta) {
    await supplierUpdateSupplyOrderStatus(order._id, { status: "confirmed", etaDate: eta });
    await load();
    setConfirmModal({ open: false, order: null, eta: "" });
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
    await load();
    setEtaModal({ open: false, order: null, eta: "" });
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
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Ordered by</th>
                <th className="px-3 py-2 w-[26rem] text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const canConfirm  = r.status === "pending";
                const canDeliver  = r.status === "confirmed";
                const canCancel   = r.status === "pending";
                const canEditEta  = r.status === "confirmed"; // change ETA while confirmed

                return (
                  <tr key={r._id} className="border-t">
                    <td className="px-3 py-2">
                      <div className="font-medium">{r.material?.name}</div>
                      <div className="text-xs text-gray-500">{r.material?.materialId} • {r.material?.category}</div>
                    </td>
                    <td className="px-3 py-2">{r.quantity}</td>
                    <td className="px-3 py-2">{formatDate(r.needDate)}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-col gap-1">
                        <span className="inline-flex w-fit items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                          {r.status}
                        </span>
                        {/* Show supplier ETA if available */}
                        <span className="text-xs text-gray-600">
                          ETA: {formatDate(r.supplierEtaDate)}
                          {r.supplierEtaUpdatedAt ? (
                            <span className="opacity-60"> (updated {formatDate(r.supplierEtaUpdatedAt)})</span>
                          ) : null}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2">{r.orderedBy?.usermail}</td>

                    <td className="px-3 py-2">
                      <div className="flex gap-2 justify-end flex-wrap">
                        <button
                          className="btn btn-xs"
                          onClick={() => setConfirmModal({
                            open: true,
                            order: r,
                            eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : "")
                          })}
                          disabled={!canConfirm}
                          title={canConfirm ? "" : "Only available when order is pending"}
                        >
                          Confirm order
                        </button>

                        <button
                          className="btn btn-xs btn-outline"
                          onClick={() => doDeliver(r)}
                          disabled={!canDeliver}
                          title={canDeliver ? "" : "Only available after you confirm"}
                        >
                          Mark delivered
                        </button>

                        <button
                          className="btn btn-xs btn-error"
                          onClick={() => doCancel(r)}
                          disabled={!canCancel}
                          title={canCancel ? "" : "You cannot cancel after confirming or delivering"}
                        >
                          Cancel order
                        </button>

                        {canEditEta && (
                          <button
                            className="btn btn-xs btn-ghost"
                            onClick={() => setEtaModal({
                              open: true,
                              order: r,
                              eta: (r.supplierEtaDate ? String(r.supplierEtaDate).slice(0,10) : "")
                            })}
                            title="Change promised delivery date"
                          >
                            Change delivery date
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

      {/* Confirm modal (requires ETA) */}
      {confirmModal.open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-4">
            <h3 className="text-lg font-semibold mb-3">Confirm order</h3>
            <p className="text-sm mb-3">
              Please provide your <strong>promised delivery date (ETA)</strong> for this order.
            </p>
            <input
              type="date"
              className="input input-bordered w-full"
              value={confirmModal.eta}
              onChange={(e) => setConfirmModal(s => ({ ...s, eta: e.target.value }))}
            />
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setConfirmModal({ open:false, order:null, eta:"" })}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={() => doConfirm(confirmModal.order, confirmModal.eta)}
                disabled={!confirmModal.eta}
              >
                Confirm with ETA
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
              <button
                className="btn btn-primary"
                onClick={() => doChangeEta(etaModal.order, etaModal.eta)}
                disabled={!etaModal.eta}
              >
                Update ETA
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
