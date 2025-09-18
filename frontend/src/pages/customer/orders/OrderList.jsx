import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  listOrders,
  getCurrentCustomerId,
  getDeliveryByOrder,
  deleteOrder,              // ⬅️ NEW import
} from "../../../services/api";

/* -------- helpers & look ---------- */
const POLL_MS = 5 * 60 * 1000; // 5 minutes

const ORDER_READY_MATCHERS = [
  "ready",
  "ready_for",
  "ready-to",
  "marked_ready",
  "ready_to",
];

function canReorder(order) {
  const s = String(order?.status || "").toLowerCase();
  return s === "completed" || s === "cancelled";
}

function money(n) {
  const v = Number(n || 0);
  return `Rs. ${v.toLocaleString()}`;
}
function badge(txt, look = "badge-ghost") {
  return <span className={`badge ${look} capitalize`}>{String(txt || "-")}</span>;
}
function orderBadge(status) {
  const s = String(status || "").toLowerCase();
  const look =
    s === "completed"
      ? "badge-success"
      : ORDER_READY_MATCHERS.some((k) => s.includes(k))
      ? "badge-warning"
      : "badge-ghost";
  return badge(s || "-", look);
}
function deliveryBadge(status) {
  const s = String(status || "").toLowerCase();
  const look =
    s === "delivered"
      ? "badge-success"
      : ["cancelled"].includes(s)
      ? "badge-neutral"
      : ["dispatched", "out_for_delivery"].includes(s)
      ? "badge-info"
      : ["arriving_soon", "at_location", "delayed"].includes(s)
      ? "badge-warning"
      : s
      ? "badge"
      : "badge-ghost";
  return badge(s || "—", look);
}
function isReadyOrder(order) {
  const s = String(order?.status || "").toLowerCase();
  return ORDER_READY_MATCHERS.some((k) => s.includes(k));
}
function deliveryMode(order) {
  return (order?.deliveryMode || order?.delivery_mode || "pickup").toLowerCase();
}
function rowColor(order, drec) {
  const mode = deliveryMode(order);
  const orderDone = String(order?.status || "").toLowerCase() === "completed";
  const ready = isReadyOrder(order);

  // Greens:
  if (mode === "pickup" && orderDone) return "bg-green-50";
  if (mode === "delivery" && orderDone && String(drec?.status || "").toLowerCase() === "delivered")
    return "bg-green-50";

  // Orange for ready states:
  if (ready) return "bg-orange-50";

  return ""; // default
}

export default function OrderList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [noCustomer, setNoCustomer] = useState(false);

  // delivery map: orderId -> delivery record (or null)
  const [deliveries, setDeliveries] = useState({});
  // previous snapshots for notifications
  const prevOrderMap = useRef(new Map());
  const prevDelivMap = useRef(new Map());
  const [toasts, setToasts] = useState([]);

  function pushToast(text, kind = "info") {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id));
    }, 5000);
  }

  async function fetchOrdersAndDeliveries() {
    setLoading(true);
    try {
      const cid = await getCurrentCustomerId();
      if (!cid) {
        setNoCustomer(true);
        setRows([]);
        setDeliveries({});
        return;
      }

      const data = await listOrders({ customerId: cid, page: 1, limit: 100 });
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

      // Build a map for fast change detection
      const newOrderMap = new Map(filtered.map((o) => [o._id, String(o.status || "")]));

      // Fetch delivery for each order (only if it's delivery mode)
      const delivPairs = await Promise.all(
        filtered.map(async (o) => {
          try {
            if (deliveryMode(o) !== "delivery") return [o._id, null];
            const rec = await getDeliveryByOrder(o._id); // may be null if not assigned yet
            return [o._id, rec || null];
          } catch {
            return [o._id, null];
          }
        })
      );
      const dmap = Object.fromEntries(delivPairs);

      // Detect changes for notifications
      filtered.forEach((o) => {
        const old = prevOrderMap.current.get(o._id);
        const now = newOrderMap.get(o._id);
        if (old !== undefined && old !== now) {
          pushToast(`Order ${o.orderNo}: status changed to ${now}`, "success");
        }
      });
      const newDelivMap = new Map(
        Object.entries(dmap).map(([k, v]) => [k, String(v?.status || "")])
      );
      filtered.forEach((o) => {
        const old = prevDelivMap.current.get(o._id);
        const now = newDelivMap.get(o._id);
        if (old !== undefined && old !== now) {
          if (now) pushToast(`Delivery for ${o.orderNo}: ${now}`, "info");
        }
      });

      // commit snapshots for next diff round
      prevOrderMap.current = newOrderMap;
      prevDelivMap.current = newDelivMap;

      setRows(filtered);
      setDeliveries(dmap);
    } catch (e) {
      console.error(e);
      setRows([]);
      setDeliveries({});
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!alive) return;
      await fetchOrdersAndDeliveries();
    })();
    const id = setInterval(fetchOrdersAndDeliveries, POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // === NEW: cancel (delete) handler ===
  async function handleCancel(order) {
    const isSubmitted = String(order?.status || "").toLowerCase() === "submitted";
    if (!isSubmitted) return; // safety no-op

    const ok = window.confirm("Are you sure to cancel order?");
    if (!ok) return;

    try {
      await deleteOrder(order._id);
      setRows((prev) => prev.filter((x) => x._id !== order._id));
      setDeliveries((prev) => {
        const copy = { ...prev };
        delete copy[order._id];
        return copy;
      });
      pushToast(`Order ${order.orderNo} cancelled`, "success");
    } catch (e) {
      console.error(e);
      alert("Failed to cancel order. Please try again.");
    }
  }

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
      {/* toast area */}
      <div className="fixed right-4 top-16 z-50 space-y-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`shadow-lg rounded-xl px-4 py-3 text-sm text-white ${
              t.kind === "success" ? "bg-emerald-500" : "bg-slate-700"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">My Orders</h1>
        <div className="flex gap-2">
          <button className="btn" onClick={fetchOrdersAndDeliveries}>Refresh</button>
        </div>
      </div>

      {loading ? (
        <div>Loading…</div>
      ) : rows.length === 0 ? (
        <div className="text-gray-600">No orders yet.</div>
      ) : (
        <div className="rounded-2xl border border-base-300 overflow-hidden">
          {/* Card-like table */}
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-base-200 sticky top-0 z-10">
                <tr className="text-left">
                  <th className="p-3">Order #</th>
                  <th className="p-3">Quotation #</th>
                  <th className="p-3">Product</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Order Status</th>
                  <th className="p-3">Delivery</th>
                  <th className="p-3">Created</th>
                  <th className="p-3">Cancel Order</th> {/* ⬅️ NEW column */}
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-base-200">
                {rows.map((o, i) => {
                  const deliv = deliveries[o._id];
                  const rowCls = rowColor(o, deliv);
                  const qid = o.quotationId?._id || o.quotationId;
                  const isSubmitted = String(o.status || "").toLowerCase() === "submitted";
                  return (
                    <tr
                      key={o._id}
                      className={`${rowCls} ${i % 2 ? "bg-base-50/40" : ""} transition-colors`}
                    >
                      <td className="p-3 font-mono">{o.orderNo || "-"}</td>
                      <td className="p-3">{o.quotationId?.quotationNo || "-"}</td>
                      <td className="p-3">{o.productId?.productName || "-"}</td>
                      <td className="p-3">{money(o.totalPrice)}</td>
                      <td className="p-3">{orderBadge(o.status)}</td>

                      {/* Delivery column */}
                      <td className="p-3">
                        {deliveryMode(o) === "delivery" ? (
                          <>
                            {deliveryBadge(deliv?.status)}
                            {deliv?.status === "delivered" && deliv?.completedAt && (
                              <div className="text-xs opacity-70">
                                {new Date(deliv.completedAt).toLocaleDateString()}
                              </div>
                            )}
                            {!deliv && <div className="text-xs opacity-70">not assigned yet</div>}
                          </>
                        ) : (
                          <span className="text-xs opacity-60">pickup</span>
                        )}
                      </td>

                      <td className="p-3">
                        {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : "—"}
                      </td>

                      {/* NEW: Cancel Order column */}
                      <td className="p-3">
                        <button
                          onClick={() => handleCancel(o)}
                          disabled={!isSubmitted}
                          className={`px-3 py-1 rounded ${
                            isSubmitted
                              ? "bg-red-600 text-white hover:bg-red-700"
                              : "bg-red-200 text-gray-500 cursor-not-allowed"
                          }`}
                          title={
                            isSubmitted
                              ? "Cancel this order"
                              : "You can cancel only while the order is SUBMITTED"
                          }
                        >
                          Cancel Order
                        </button>
                      </td>

                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <Link
                            className="link link-primary"
                            to={`/customer/orders/${o._id}`}
                          >
                            View
                          </Link>
                          {canReorder(o) && qid && (
                            <Link
                              to={`/customer/orders/new?quotationId=${qid}&reorder=1`}
                              className="px-3 py-1 rounded bg-purple-600 text-white hover:bg-purple-700"
                              title="Place the same order again"
                            >
                              Re-order
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
