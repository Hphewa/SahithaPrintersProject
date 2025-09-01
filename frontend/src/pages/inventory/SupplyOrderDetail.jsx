// frontend/src/pages/inventory/SupplyOrderDetail.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  getSupplyOrder,
  receiveSupplyOrder, // POST /api/supply-orders/:id/receive
} from "../../services/api";

function formatDate(d) {
  if (!d) return "-";
  try { return new Date(d).toLocaleDateString(); } catch { return "-"; }
}
function formatDateTime(d) {
  if (!d) return "-";
  try { return new Date(d).toLocaleString(); } catch { return "-"; }
}

const STATUS_STYLES = {
  pending:   "bg-gray-100 text-gray-700",
  confirmed: "bg-blue-100 text-blue-700",
  delivered: "bg-amber-100 text-amber-700",
  received:  "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

export default function SupplyOrderDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const [row, setRow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [receiveQty, setReceiveQty] = useState("");

  async function load() {
    setLoading(true); setErr("");
    try {
      const data = await getSupplyOrder(id);
      setRow(data?.data || data);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const remaining = useMemo(() => {
    if (!row) return 0;
    const rcv = Number(row.receivedQty || 0);
    return Math.max(0, Number(row.quantity || 0) - rcv);
  }, [row]);

  const canReceive = row?.status === "delivered" && remaining > 0;

  async function doReceive(e) {
    e.preventDefault();
    if (!canReceive) return; // guard
    const qty = Number(receiveQty);
    if (!qty || qty <= 0) return alert("Enter a valid quantity.");
    if (qty > remaining) {
      if (!window.confirm(`You entered ${qty} which exceeds remaining ${remaining}. Continue?`)) return;
    }
    try {
      await receiveSupplyOrder(row._id, { qty, note: "Receive from detail page" });
      setReceiveQty("");
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  }

  if (loading) return <div className="max-w-5xl mx-auto p-4">Loading…</div>;
  if (err) return (
    <div className="max-w-5xl mx-auto p-4">
      <div className="text-red-600 mb-3">{err}</div>
      <button className="btn" onClick={() => nav(-1)}>Back</button>
    </div>
  );
  if (!row) return null;

  return (
    <div className="max-w-5xl mx-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-semibold">Supply Order</h1>
          <div className="text-sm text-gray-500">
            Material: <span className="font-medium">{row.material?.name}</span>{" "}
            <span className="text-gray-400">({row.material?.materialId} • {row.material?.category})</span>
          </div>
          <div className="text-sm text-gray-500">
            Supplier: <span className="font-medium">{row.supplier?.name}</span>{" "}
            <span className="text-gray-400">({row.supplier?.company_name})</span>
          </div>
        </div>
        <div className="flex gap-2">
          <Link className="btn btn-ghost" to="/inventory/supply-orders">Back to list</Link>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid md:grid-cols-4 gap-3">
        <div className="p-3 rounded-lg bg-gray-50">
          <div className="text-xs text-gray-500">Ordered qty</div>
          <div className="text-lg font-semibold">{row.quantity}</div>
        </div>
        <div className="p-3 rounded-lg bg-gray-50">
          <div className="text-xs text-gray-500">Received qty</div>
          <div className="text-lg font-semibold">{row.receivedQty || 0}</div>
        </div>
        <div className="p-3 rounded-lg bg-gray-50">
          <div className="text-xs text-gray-500">Remaining</div>
          <div className="text-lg font-semibold">{remaining}</div>
        </div>
        <div className="p-3 rounded-lg bg-gray-50">
          <div className="text-xs text-gray-500 mb-1">Status</div>
          <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${STATUS_STYLES[row.status] || STATUS_STYLES.pending}`}>
            {row.status}
          </span>
        </div>
      </div>

      {/* Dates */}
      <div className="grid md:grid-cols-4 gap-3 mt-4">
        <div className="p-3 rounded-lg bg-gray-50">
          <div className="text-xs text-gray-500">Need by</div>
          <div className="text-sm">{formatDate(row.needDate)}</div>
        </div>
        <div className="p-3 rounded-lg bg-gray-50">
          <div className="text-xs text-gray-500">Supplier ETA</div>
          <div className="text-sm">{formatDate(row.supplierEtaDate)}</div>
        </div>
        <div className="p-3 rounded-lg bg-gray-50">
          <div className="text-xs text-gray-500">Confirmed</div>
          <div className="text-sm">{formatDateTime(row.confirmedAt)}</div>
        </div>
        <div className="p-3 rounded-lg bg-gray-50">
          <div className="text-xs text-gray-500">Delivered</div>
          <div className="text-sm">{formatDateTime(row.deliveredAt)}</div>
        </div>
      </div>

      {/* Note */}
      {row.note ? (
        <div className="mt-4">
          <div className="text-xs text-gray-500">Note</div>
          <div className="text-sm bg-gray-50 rounded p-3">{row.note}</div>
        </div>
      ) : null}

      {/* Receive area – only show the form when it actually makes sense */}
      {canReceive ? (
        <div className="mt-6 border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="font-medium">Receive items</div>
            <div className="text-xs text-gray-500">
              Allowed while status is <span className="font-semibold">delivered</span>
            </div>
          </div>
          <form className="mt-3 flex flex-col sm:flex-row gap-2" onSubmit={doReceive}>
            <input
              className="input input-bordered w-full sm:w-40"
              type="number"
              min="1"
              placeholder={`Remaining ${remaining}`}
              value={receiveQty}
              onChange={(e) => setReceiveQty(e.target.value)}
            />
            <button className="btn btn-primary">Receive</button>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => setReceiveQty(String(remaining))}
            >
              Fill remaining
            </button>
          </form>
        </div>
      ) : (
        <div className="mt-6 border rounded-lg p-4 bg-gray-50">
          <div className="flex items-center justify-between">
            <div className="font-medium">Receive items</div>
            {row.status === "received" ? (
              <span className="inline-flex px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
                Fully received
              </span>
            ) : (
              <span className="text-xs text-gray-500">Receiving unavailable</span>
            )}
          </div>
          <div className="mt-2 text-sm text-gray-600">
            {row.status === "received" && (
              <>
                This order was fully received
                {row.receivedAt ? <> on <strong>{formatDateTime(row.receivedAt)}</strong></> : null}.
              </>
            )}
            {row.status === "cancelled" && <>Order was cancelled; receiving is disabled.</>}
            {row.status === "pending" && <>Supplier hasn’t confirmed/delivered yet.</>}
            {row.status === "confirmed" && <>Awaiting delivery from supplier.</>}
            {row.status === "delivered" && remaining === 0 && <>All items already received.</>}
          </div>
        </div>
      )}

      {/* Receipts */}
      {Array.isArray(row.receipts) && row.receipts.length > 0 && (
        <div className="mt-6">
          <div className="font-medium mb-2">Receipts</div>
          <div className="rounded border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left">Date</th>
                  <th className="px-3 py-2 text-left">Qty</th>
                  <th className="px-3 py-2 text-left">By</th>
                  <th className="px-3 py-2 text-left">Note</th>
                  <th className="px-3 py-2 text-left">Receipt ID</th>
                </tr>
              </thead>
              <tbody>
                {row.receipts.map((r) => (
                  <tr key={r._id || r.receiptId} className="border-t">
                    <td className="px-3 py-2">{formatDateTime(r.receivedAt)}</td>
                    <td className="px-3 py-2">{r.items?.[0]?.qtyBase ?? "-"}</td>
                    <td className="px-3 py-2">
                      {typeof r.receivedBy === "object"
                        ? (r.receivedBy?.usermail || r.receivedBy?._id || "—")
                        : (r.receivedBy || "—")}
                    </td>
                    <td className="px-3 py-2">{r.note || "—"}</td>
                    <td className="px-3 py-2">{r.receiptId || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
