// frontend/src/pages/customer/orders/OrderList.jsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listOrders, getCurrentCustomerId } from "../../../services/api";

export default function OrderList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [noCustomer, setNoCustomer] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        // must be logged in as a customer
        const cid = await getCurrentCustomerId();
        if (!cid) {
          if (alive) {
            setNoCustomer(true);
            setRows([]);
          }
          return;
        }

        // fetch orders scoped to this customer
        const data = await listOrders({ customerId: cid, page: 1, limit: 100 });

        // extra safety: client-side filter so ONLY their orders render
        const list = Array.isArray(data) ? data : data?.data || [];
        const filtered = list.filter((o) => {
          const oCid =
            o?.customerId?._id ??
            o?.customerId ??
            o?.quotationId?.customerId?._id ??
            o?.quotationId?.customerId ??
            o?.quotationId?.customer?._id ??
            null;
          return String(oCid) === String(cid);
        });

        if (alive) setRows(filtered);
      } catch (e) {
        console.error(e);
        if (alive) setRows([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  if (noCustomer) {
    return (
      <div className="p-6">
        <div className="text-red-600 mb-2">Please sign in as a customer to view your orders.</div>
        <Link to="/login" className="text-indigo-600 hover:underline">Go to login</Link>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">My Orders</h1>
      </div>

      {loading ? (
        <div>Loading…</div>
      ) : rows.length === 0 ? (
        <div className="text-gray-600">No orders yet.</div>
      ) : (
        <div className="overflow-x-auto border rounded">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="p-3">Order #</th>
                <th className="p-3">Quotation #</th>
                <th className="p-3">Product</th>
                <th className="p-3">Total</th>
                <th className="p-3">Status</th>
                <th className="p-3">Created</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o._id} className="border-t">
                  <td className="p-3">{o.orderNo || "-"}</td>
                  <td className="p-3">{o.quotationId?.quotationNo || "-"}</td>
                  <td className="p-3">{o.productId?.productName || "-"}</td>
                  <td className="p-3">Rs. {o.totalPrice}</td>
                  <td className="p-3">
                    <span className="px-2 py-1 rounded bg-gray-100">{o.status}</span>
                  </td>
                  <td className="p-3">
                    {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : "—"}
                  </td>
                  <td className="p-3">
                    <Link
                      className="text-indigo-600 hover:underline"
                      to={`/customer/orders/${o._id}`}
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
