// frontend/src/pages/customer/quotations/QuotationList.jsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchQuotationsByCustomer,
  getCurrentCustomerId, // async
} from "../../../services/api";

export default function QuotationList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);

        // getCurrentCustomerId is async -> MUST await
        const customerId = await getCurrentCustomerId();
        if (!customerId) {
          setRows([]);
          return;
        }

        const data = await fetchQuotationsByCustomer(customerId);
        setRows(Array.isArray(data) ? data : []);
      } catch (e) {
        console.error(e);
        alert("Failed to load quotations");
        setRows([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Enable "Order now" only when quotation is accepted and has a final price
  const canOrder = (q) => q?.status === "accepted" && q?.finalPrice != null;

  const fmtMoney = (n) =>
    typeof n === "number" ? `Rs. ${n.toLocaleString("en-LK")}` : "—";

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">My Quotations</h1>
        <Link
          to="/customer/quotations/new"
          className="px-4 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
        >
          + New Quotation
        </Link>
      </div>

      {loading ? (
        <div>Loading…</div>
      ) : rows.length === 0 ? (
        <div className="text-gray-600">
          No quotations yet. Click “New Quotation” to create one.
        </div>
      ) : (
        <div className="overflow-x-auto border rounded">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="p-3">Quotation #</th>
                <th className="p-3">Product</th>
                <th className="p-3">Qty</th>
                <th className="p-3">Status</th>
                <th className="p-3">Final Price</th>
                <th className="p-3">Requested</th>
                <th className="p-3"></th>
                <th className="p-3">Order</th> {/* NEW */}
              </tr>
            </thead>
            <tbody>
              {rows.map((q) => (
                <tr key={q._id} className="border-t">
                  <td className="p-3">{q.quotationNo || "-"}</td>
                  <td className="p-3">
                    {q.productId?.productName || q.product?.productName || "-"}
                  </td>
                  <td className="p-3">{q.quantity}</td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-1 rounded ${
                        q.status === "accepted"
                          ? "bg-emerald-100 text-emerald-700"
                          : q.status === "rejected"
                          ? "bg-red-100 text-red-700"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {q.status}
                    </span>
                  </td>
                  <td className="p-3">{fmtMoney(q.finalPrice)}</td>
                  <td className="p-3">
                    {q.createdAt
                      ? new Date(q.createdAt).toLocaleDateString()
                      : "—"}
                  </td>
                  <td className="p-3">
                    <Link
                      to={`/customer/quotations/${q._id}`}
                      className="text-indigo-600 hover:underline"
                    >
                      View
                    </Link>
                  </td>
                  <td className="p-3">
                    {canOrder(q) ? (
                      <Link
                        to={`/customer/orders/new?quotationId=${q._id}`}
                        className="px-3 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        Order now
                      </Link>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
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
