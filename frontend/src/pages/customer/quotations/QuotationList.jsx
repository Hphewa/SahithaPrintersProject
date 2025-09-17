// frontend/src/pages/customer/quotations/QuotationList.jsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchQuotationsByCustomer,
  getCurrentCustomerIdStrict, // ⬅️ use strict version
  deleteQuotation,
  listOrders,
} from "../../../services/api";

export default function QuotationList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [noCustomer, setNoCustomer] = useState(false);
  const [byQuote, setByQuote] = useState({}); // latest order per quotation

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);

        // must be signed in as a customer
        const customerId = await getCurrentCustomerIdStrict();
        if (!alive) return;

        if (!customerId) {
          setNoCustomer(true);
          setRows([]);
          return;
        }

        const data = await fetchQuotationsByCustomer(customerId);
        if (!alive) return;
        setRows(Array.isArray(data) ? data : []);

        // Also load my orders; backend auto-scopes to me
        const orders = await listOrders({ page: 1, limit: 1000 });
        if (!alive) return;
        // Build "latest order per quotation" map.
        // getAll() is sorted createdAt DESC, so first occurrence is latest.
        const map = {};
        (orders || []).forEach((o) => {
          const qid = o.quotationId?._id || o.quotationId;
          if (!map[qid]) map[qid] = o;
        });
        setByQuote(map);
      } catch (e) {
        console.error(e);
        if (!alive) return;
        setNoCustomer(true);
        setRows([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Enable "Order now" only when quotation is accepted and has a final price
  // const canOrder = (q) => q?.status === "accepted" && q?.finalPrice != null;

// const latestOrder = (qId) => byQuote[qId] || null;
// const isActiveOrder = (o) => o && !["completed", "cancelled"].includes(o.status);
// const canOrder = (q) => {
//    const o = latestOrder(q._id);
//    return q?.status === "accepted" && q?.finalPrice != null && !isActiveOrder(o);
//  };
//  // Reorder allowed once the last order is completed (add "cancelled" if you want)
//  const canReorder = (q) => {
//    const o = latestOrder(q._id);
//    return q?.status === "accepted" && q?.finalPrice != null && o && o.status === "completed";
//  };

 const latestOrder = (qId) => byQuote[qId] || null;
 const isActiveOrder = (o) => o && !["completed", "cancelled"].includes(o.status);
 // Enable "Order now" only when accepted + priced AND there is no active order
 const canOrder = (q) => {
   const o = latestOrder(q._id);
   return q?.status === "accepted" && q?.finalPrice != null && !isActiveOrder(o);
 };


  const fmtMoney = (n) =>
    typeof n === "number" ? `Rs. ${n.toLocaleString("en-LK")}` : "—";

  // Handle Delete
  const handleDelete = async (quotationId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this quotation?"
    );
    if (!confirmDelete) return;

    try {
      await deleteQuotation(quotationId);
      setRows((prev) => prev.filter((q) => q._id !== quotationId));
      alert("Quotation deleted successfully.");
    } catch (error) {
      console.error(error);
      alert("Failed to delete quotation.");
    }
  };

  if (!loading && noCustomer) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-semibold mb-4">My Quotations</h1>
        <div className="text-red-600">
          Please sign in as a customer to view your quotations.
        </div>
        <div className="mt-2">
          <Link to="/login" className="text-indigo-600 hover:underline">
            Go to login
          </Link>
        </div>
      </div>
    );
  }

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
                <th className="p-3">Actions</th>
                <th className="p-3">Order</th>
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
                      className="px-3 py-1 rounded bg-blue-500 text-white hover:bg-blue-600 mr-2"
                    >
                      View
                    </Link>

                    {q.status === "pending" ? (
                      <>
                        <Link
                          to={`/customer/quotations/edit/${q._id}`}
                          className="px-3 py-1 rounded bg-yellow-500 text-white hover:bg-yellow-600 mr-2"
                        >
                          Edit
                        </Link>
                        <button
                          onClick={() => handleDelete(q._id)}
                          className="px-3 py-1 rounded bg-red-500 text-white hover:bg-red-600"
                        >
                          Delete
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="px-3 py-1 rounded bg-yellow-200 text-gray-500 cursor-not-allowed mr-2">
                          Edit
                        </span>
                        <span className="px-3 py-1 rounded bg-red-200 text-gray-500 cursor-not-allowed">
                          Delete
                        </span>
                      </>
                    )}
                  </td>
                  <td className="p-3">
              {canOrder(q) ? (
                      <Link
                        to={`/customer/orders/new?quotationId=${q._id}`}
                        className="px-3 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        Order now
                      </Link>
                    ) : (() => {
                      const o = latestOrder(q._id);
                      if (o && isActiveOrder(o)) {
                        return (
                          <div className="flex items-center gap-2">
                            <span className="px-3 py-1 rounded bg-gray-200 text-gray-500 cursor-not-allowed">
                              Ordered
                            </span>
                            <Link
                              to={`/customer/orders/${o._id}`}
                              className="px-3 py-1 rounded bg-blue-600 text-white hover:bg-blue-700"
                              title={`View order (${o.status})`}
                            >
                              View order
                            </Link>
                          </div>
                        );
                      }
                      return <span className="text-gray-400">—</span>;
                    })()}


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
