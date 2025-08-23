// frontend/src/pages/orderManager/quotations/OMQuotationList.jsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listQuotations, updateQuotation } from "../../../services/api";

const ALL_STATUSES = ["pending", "quoted", "accepted", "rejected", "cancelled"];

export default function OMQuotationList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");

  async function load() {
    setLoading(true);
    try {
      const data = await listQuotations({ page: 1, limit: 100, status });
      setRows(data);
    } catch (e) {
      console.error(e);
      alert("Failed to load quotations");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [status]);

  const onChangeStatus = async (id, next) => {
    try {
      await updateQuotation(id, { status: next });
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || "Failed to update status");
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Customers Quotations</h1>

        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600">Filter status:</label>
          <select
            className="border rounded px-2 py-1"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">(all)</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div>Loading…</div>
      ) : rows.length === 0 ? (
        <div className="text-gray-600">No quotations found.</div>
      ) : (
        <div className="overflow-x-auto border rounded">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="p-3">#</th>
                <th className="p-3">Product</th>
                <th className="p-3">Qty</th>
                <th className="p-3">Paper</th>
                <th className="p-3">Color</th>
                <th className="p-3">Status</th>
                <th className="p-3">Final</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((q) => (
                <tr key={q._id} className="border-t">
                  <td className="p-3">{q.quotationNo || "-"}</td>
                  <td className="p-3">{q.productId?.productName || "-"}</td>
                  <td className="p-3">{q.quantity}</td>
                  <td className="p-3">{q.paperTypeId?.paperType || "-"}</td>
                  <td className="p-3">{q.colorMode}</td>
                  <td className="p-3">
                    <select
                      className="border rounded px-2 py-1"
                      value={q.status}
                      onChange={(e) => onChangeStatus(q._id, e.target.value)}
                    >
                      {ALL_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3">
                    {q.finalPrice != null ? `Rs. ${q.finalPrice}` : "—"}
                  </td>
                  <td className="p-3">
                    <Link
                      className="text-indigo-600 hover:underline"
                      to={`/order-manager/quotations/${q._id}`}
                    >
                      Price / Review
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
