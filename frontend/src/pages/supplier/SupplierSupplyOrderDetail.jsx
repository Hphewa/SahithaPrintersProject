import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getMySupplyOrder, API_BASE } from "../../services/api";

function formatDate(d) { if (!d) return "-"; try { return new Date(d).toLocaleDateString(); } catch { return "-"; } }
function fmtLKR(n) { return typeof n === "number" && isFinite(n) ? new Intl.NumberFormat("en-LK",{style:"currency",currency:"LKR"}).format(n) : "-"; }
const absUrl = (u) => !u ? null : (new URL(u, API_BASE).href);

export default function SupplierSupplyOrderDetail() {
  const { id } = useParams();
  const [row, setRow] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        setErr("");
        const data = await getMySupplyOrder(id);
        setRow(data);
      } catch (e) {
        setErr(e?.response?.data?.message || e.message || "Request failed");
      }
    })();
  }, [id]);

  if (err) return <div className="max-w-6xl mx-auto p-4 text-red-600">{err}</div>;
  if (!row) return <div className="max-w-6xl mx-auto p-4">Loading…</div>;

  const unit = row.unitPrice ?? row.initialUnitPrice ?? null;
  const total = unit != null ? Number(row.quantity || 0) * unit : null;

  return (
    <div className="max-w-6xl mx-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Supply Order</h1>
        <Link className="btn btn-ghost" to="/supplier/supply-orders">Back to list</Link>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Material</div>
          <div className="font-medium">{row.material?.name}</div>
          <div className="text-xs text-gray-500">
            {row.material?.materialId} • {row.material?.category}
          </div>
        </div>

        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Supplier</div>
          <div className="font-medium">{row.supplier?.name}</div>
          <div className="text-xs text-gray-500">{row.supplier?.company_name}</div>
        </div>

        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Status</div>
          <div className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
            {row.status}
          </div>
        </div>

        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Ordered qty</div>
          <div className="font-medium">{row.quantity}</div>
        </div>

        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Unit price</div>
          <div className="font-medium">{unit != null ? fmtLKR(unit) : "-"}</div>
        </div>

        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Total</div>
          <div className="font-medium">{total != null ? fmtLKR(total) : "-"}</div>
        </div>

        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Need by</div>
          <div className="font-medium">{formatDate(row.needDate)}</div>
        </div>

        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Supplier ETA</div>
          <div className="font-medium">{formatDate(row.supplierEtaDate)}</div>
          {row.supplierEtaUpdatedAt && (
            <div className="text-xs text-gray-500">Updated {formatDate(row.supplierEtaUpdatedAt)}</div>
          )}
        </div>

        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Ordered by</div>
          <div className="font-medium">{row.orderedBy?.usermail || "-"}</div>
        </div>
      </div>

      {/* Payments */}
      <div className="grid md:grid-cols-2 gap-6 mt-6">
        <div className="p-4 bg-white rounded border">
          <div className="font-medium mb-2">Advance payment</div>
          <div>Amount: {row.advancePayment?.amount != null ? fmtLKR(row.advancePayment.amount) : "—"}</div>
          {row.advancePayment?.receipt?.url && (
            <a className="link" href={absUrl(row.advancePayment.receipt.url)} target="_blank" rel="noreferrer">
              View receipt
            </a>
          )}
          {row.advancePayment?.verified && <div className="text-green-700 text-sm mt-1">Verified</div>}
        </div>

        <div className="p-4 bg-white rounded border">
          <div className="font-medium mb-2">Final payment</div>
          <div>Amount: {row.finalPayment?.amount != null ? fmtLKR(row.finalPayment.amount) : "—"}</div>
          {row.finalPayment?.receipt?.url && (
            <a className="link" href={absUrl(row.finalPayment.receipt.url)} target="_blank" rel="noreferrer">
              View receipt
            </a>
          )}
          {row.finalPayment?.verified && <div className="text-green-700 text-sm mt-1">Verified</div>}
        </div>
      </div>

      {/* Notes */}
      {row.note && (
        <div className="p-4 bg-white rounded border mt-6">
          <div className="text-sm text-gray-600 mb-1">Note</div>
          <div>{row.note}</div>
        </div>
      )}
    </div>
  );
}
