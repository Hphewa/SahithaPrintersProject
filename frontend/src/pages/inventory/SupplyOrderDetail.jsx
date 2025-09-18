// frontend/src/pages/inventory/SupplyOrderDetail.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  getSupplyOrder,
  receiveSupplyOrder,
  uploadSupplyAdvanceReceipt,
  uploadSupplyFinalReceipt,
  API_BASE,
} from "../../services/api";

function formatDate(d) { if (!d) return "-"; try { return new Date(d).toLocaleDateString(); } catch { return "-"; } }
function formatDateTime(d) { if (!d) return "-"; try { return new Date(d).toLocaleString(); } catch { return "-"; } }
function fmtLKR(n) { return typeof n === "number" && isFinite(n) ? new Intl.NumberFormat("en-LK",{style:"currency",currency:"LKR"}).format(n) : "-"; }

const STATUS_STYLES = {
  pending:   "bg-gray-100 text-gray-700",
  confirmed: "bg-blue-100 text-blue-700",
  delivered: "bg-amber-100 text-amber-700",
  received:  "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

// Make relative /uploads links absolute so they open correctly
function absUrl(u) {
  if (!u) return null;
  try { return new URL(u).href; } catch {
    const base = API_BASE.replace(/\/$/, "");
    return `${base}${u.startsWith("/") ? "" : "/"}${u}`;
  }
}

export default function SupplyOrderDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const [row, setRow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [receiveQty, setReceiveQty] = useState("");

  // files only (amount inputs removed)
  const [advFile, setAdvFile] = useState(null);
  const [finalFile, setFinalFile] = useState(null);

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

  const unit   = row?._pricing?.unit  ?? row?.unitPrice ?? row?.initialUnitPrice ?? null;
  const total  = row?._pricing?.total ?? (unit != null ? unit * (row?.quantity || 0) : null);
  const advDue = row?._pricing?.advanceDue ?? null;

  async function doReceive(e) {
    e.preventDefault();
    if (!canReceive) return;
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

  // ---- Uploads with auto-computed amounts (no inputs) ----
  async function uploadAdvance(e) {
    e.preventDefault();
    if (!row) return;
    if (row.paymentMode === "full") return alert("Advance is not applicable (full payment mode).");

    // compute advance due
    let amount = advDue;
    if (amount == null) {
      if (unit == null || total == null) return alert("Cannot compute advance – missing unit price.");
      const pct = Number(row.advancePercent || 50);
      amount = Math.round((total * pct) / 100);
    }

    if (!(amount > 0)) return alert("Computed advance amount is invalid.");
    try {
      await uploadSupplyAdvanceReceipt(row._id, { amount, file: advFile });
      setAdvFile(null);
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  }

  async function uploadFinal(e) {
    e.preventDefault();
    if (!row) return;
    if (total == null) return alert("Cannot compute final amount – missing unit price.");
    const already = Number(row?.advancePayment?.amount || 0);
    const amount = Math.max(0, total - already);
    if (!(amount > 0)) return alert("Computed final amount is zero. Nothing to upload.");
    try {
      await uploadSupplyFinalReceipt(row._id, { amount, file: finalFile });
      setFinalFile(null);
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

      {/* Pricing */}
      <div className="grid md:grid-cols-3 gap-3 mt-4">
        <div className="p-3 rounded-lg bg-gray-50">
          <div className="text-xs text-gray-500">Unit price</div>
          <div className="text-sm font-semibold">{unit != null ? fmtLKR(unit) : "-"}</div>
        </div>
        <div className="p-3 rounded-lg bg-gray-50">
          <div className="text-xs text-gray-500">Total</div>
          <div className="text-sm font-semibold">{total != null ? fmtLKR(total) : "-"}</div>
        </div>
        <div className="p-3 rounded-lg bg-gray-50">
          <div className="text-xs text-gray-500">Terms</div>
          <div className="text-sm">
            {row.paymentMode === "full" ? "Full up-front" : `Advance ${row.advancePercent || 50}%`}
            {advDue != null && row.paymentMode !== "full" ? <> • Advance due {fmtLKR(advDue)}</> : null}
          </div>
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

      {/* Payments */}
      <div className="mt-6 grid md:grid-cols-2 gap-4">
        {/* Advance (when confirmed & mode=advance) */}
        <div className="border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="font-medium">Advance payment</div>
            <div className="text-xs text-gray-500">
              {row.status === "confirmed" && row.paymentMode !== "full" ? "Enabled" : "Unavailable"}
            </div>
          </div>

          <div className="mt-2 text-sm">
            Current: {row.advancePayment?.amount != null ? <b>{fmtLKR(row.advancePayment.amount)}</b> : "—"}{" "}
            {row.advancePayment?.receipt?.url ? (
              <a className="link ml-1" href={absUrl(row.advancePayment.receipt.url)} target="_blank" rel="noreferrer">View receipt</a>
            ) : null}
            {row.advancePayment?.verified ? <span className="ml-2 text-green-700 text-xs">Verified by supplier</span> : null}
          </div>

          {row.status === "confirmed" && row.paymentMode !== "full" && (
            <form className="mt-3 flex flex-col sm:flex-row gap-2" onSubmit={uploadAdvance}>
              <input
                className="file-input file-input-bordered w-full sm:w-64"
                type="file"
                onChange={(e) => setAdvFile(e.target.files?.[0] || null)}
              />
              <button className="btn btn-primary">Upload receipt</button>
            </form>
          )}
        </div>

        {/* Final (after received) */}
        <div className="border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="font-medium">Final payment</div>
            <div className="text-xs text-gray-500">
              {row.status === "received" ? "Enabled" : "Unavailable until items are fully received"}
            </div>
          </div>

          <div className="mt-2 text-sm">
            Current: {row.finalPayment?.amount != null ? <b>{fmtLKR(row.finalPayment.amount)}</b> : "—"}{" "}
            {row.finalPayment?.receipt?.url ? (
              <a className="link ml-1" href={absUrl(row.finalPayment.receipt.url)} target="_blank" rel="noreferrer">View receipt</a>
            ) : null}
            {row.finalPayment?.verified ? <span className="ml-2 text-green-700 text-xs">Verified by supplier</span> : null}
          </div>

          {row.status === "received" && (
            <form className="mt-3 flex flex-col sm:flex-row gap-2" onSubmit={uploadFinal}>
              <input
                className="file-input file-input-bordered w-full sm:w-64"
                type="file"
                onChange={(e) => setFinalFile(e.target.files?.[0] || null)}
              />
              <button className="btn btn-primary">Upload receipt</button>
            </form>
          )}
        </div>
      </div>

      {/* Note */}
      {row.note ? (
        <div className="mt-4">
          <div className="text-xs text-gray-500">Note</div>
          <div className="text-sm bg-gray-50 rounded p-3">{row.note}</div>
        </div>
      ) : null}

      {/* Receive area */}
      {canReceive ? (
        <div className="mt-6 border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="font-medium">Receive items</div>
            <div className="text-xs text-gray-500">Allowed while status is <span className="font-semibold">delivered</span></div>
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
            <button className="btn btn-ghost" type="button" onClick={() => setReceiveQty(String(remaining))}>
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
            {row.status === "received" && <>This order was fully received{row.receivedAt ? <> on <strong>{formatDateTime(row.receivedAt)}</strong></> : null}.</>}
            {row.status === "cancelled" && <>Order was cancelled; receiving is disabled.</>}
            {row.status === "pending" && <>Supplier hasn’t confirmed/delivered yet.</>}
            {row.status === "confirmed" && <>Awaiting delivery from supplier.</>}
            {row.status === "delivered" && remaining === 0 && <>All items already received.</>}
          </div>
        </div>
      )}

      {/* Receipts table – removed per your request */}
    </div>
  );
}
