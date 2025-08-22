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
                    <span className="px-2 py-1 rounded bg-gray-100">
                      {q.status}
                    </span>
                  </td>
                  <td className="p-3">
                    {q.finalPrice != null ? `Rs. ${q.finalPrice}` : "—"}
                  </td>
                  <td className="p-3">
                    {q.createdAt ? new Date(q.createdAt).toLocaleDateString() : "—"}
                  </td>
                  <td className="p-3">
                    <Link
                      to={`/customer/quotations/${q._id}`}
                      className="text-indigo-600 hover:underline"
                    >
                      View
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
