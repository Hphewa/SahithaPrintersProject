import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listOrders, deleteOrder } from "../../../services/api";

const ALL = ["submitted","confirmed","designing","printing","ready","completed","cancelled"];

export default function OMOrderList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await listOrders({ page: 1, limit: 100, status });
        setRows(data);
      } finally {
        setLoading(false);
      }
    })();
  }, [status]); // only depends on status

  async function handleRemove(o) {
    const ok = window.confirm("Are you sure you want to delete this order?");
    if (!ok) return;

    try {
      await deleteOrder(o._id);
      setRows((prev) => prev.filter((x) => x._id !== o._id));
    } catch (e) {
      console.error(e);
      alert("Failed to delete order. Please try again.");
    }
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Orders</h1>
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600">Filter:</label>
          <select
            className="border rounded px-2 py-1"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">(all)</option>
            {ALL.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div>Loading…</div>
      ) : rows.length === 0 ? (
        <div className="text-gray-600">No orders.</div>
      ) : (
        <div className="overflow-x-auto border rounded">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="p-3">Order #</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Product</th>
                <th className="p-3">Total</th>
                <th className="p-3">Status</th>
                <th className="p-3">Created</th>
                <th className="p-3">Remove order</th> {/* NEW column */}
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o._id} className="border-t">
                  <td className="p-3">{o.orderNo || "-"}</td>
                  <td className="p-3">
                    {`${o.customerId?.first_name || ""} ${o.customerId?.last_name || ""}`.trim() || "-"}
                  </td>
                  <td className="p-3">{o.productId?.productName || "-"}</td>
                  <td className="p-3">Rs. {o.totalPrice}</td>
                  <td className="p-3">{o.status}</td>
                  <td className="p-3">
                    {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : "—"}
                  </td>

                  {/* NEW: always-enabled delete */}
                  <td className="p-3">
                    <button
                      onClick={() => handleRemove(o)}
                      className="px-3 py-1 rounded bg-red-600 text-white hover:bg-red-700"
                      title="Delete this order"
                    >
                      Delete
                    </button>
                  </td>

                  <td className="p-3">
                    <Link
                      className="text-indigo-600 hover:underline"
                      to={`/order-manager/orders/${o._id}`}
                    >
                      Open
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
