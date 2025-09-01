import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  listOrdersOwner,
  getDeliveryByOrder,
} from "../../../services/api";
import AssignDeliveryModal from "../AssignDeliveryModal";

/* ---------------- helpers ---------------- */
function fmtDate(d) {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "-" : x.toLocaleDateString();
}
function pickNeedDate(o) {
  return (
    o?.needDate ||
    o?.need_date ||
    o?.quotationId?.needDate ||
    o?.quotationId?.need_date ||
    o?.quotation?.needDate ||
    o?.quotation?.need_date ||
    null
  );
}
function pickProductName(o) {
  return (
    o?.product?.name ||
    o?.productName ||
    o?.productId?.name ||
    o?.productId?.productName ||
    o?.quotationId?.productId?.productName ||
    o?.quotation?.productId?.productName ||
    o?.quotationId?.product?.name ||
    o?.quotationId?.productName ||
    o?.quotationId?.productId?.name ||
    o?.quotation?.product?.name ||
    o?.quotation?.productName ||
    o?.quotation?.productId?.name ||
    "-"
  );
}
// SAME rule you asked for:
function isDeliveryAllowed(o) {
  const status = String(o?.status || "").toLowerCase();
  const mode = String(o?.deliveryMode || o?.delivery_mode || "").toLowerCase();
  return status === "completed" && mode === "delivery";
}

/* ---------------- component ---------------- */
export default function CompletedOrdersCard({ limit = 6 }) {
  const navigate = useNavigate();

  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // delivery modal
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [deliveryOrder, setDeliveryOrder] = useState(null);

  // to grey out if already assigned
  const [deliveryByOrder, setDeliveryByOrder] = useState({}); // { orderId: delivery or null }

  async function load() {
    setBusy(true);
    setErr("");
    try {
      // fetch only completed orders
      const completed = await listOrdersOwner({ status: "completed" });
      const limited = completed.slice(0, limit);
      setRows(limited);

      // hydrate delivery records (to show "Assigned Delivery")
      const pairs = await Promise.all(
        limited.map(async (o) => {
          try {
            const d = await getDeliveryByOrder(o._id);
            return [o._id, d];
          } catch {
            return [o._id, null];
          }
        })
      );
      const map = {};
      pairs.forEach(([k, v]) => (map[k] = v));
      setDeliveryByOrder(map);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { load(); }, []); // once

  const hasAny = rows.length > 0;
  const list = useMemo(() => rows, [rows]);

  return (
    <div className="card bg-base-200">
      <div className="card-body">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">Completed orders (delivery stage)</h3>
          <div className="flex gap-2">
            <button className="btn btn-sm" onClick={load}>Refresh</button>
            {/* optional deep link to Confirm Orders filtered view */}
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => navigate("/owner/confirm-orders?filter=completed")}
            >
              See all
            </button>
          </div>
        </div>

        {err && <div className="alert alert-error mt-2">{err}</div>}
        {busy && <div>Loading…</div>}
        {!busy && !hasAny && <div className="text-sm opacity-70">No completed orders yet.</div>}

        {!busy && hasAny && (
          <div className="overflow-x-auto mt-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Product</th>
                  <th>Need date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.map((o) => {
                  const need = pickNeedDate(o);
                  const pn = pickProductName(o);
                  const deliveryAssigned = !!(deliveryByOrder[o._id]) &&
                    deliveryByOrder[o._id].status !== "cancelled";
                  const canAssign = isDeliveryAllowed(o);

                  return (
                    <tr key={o._id} className="bg-green-50">
                      <td className="font-mono">{o.orderNo}</td>
                      <td>
                        {o.customerId?.first_name || o.customerId?.name}{" "}
                        {o.customerId?.last_name || ""}
                      </td>
                      <td className="max-w-xs truncate">{pn}</td>
                      <td>{fmtDate(need)}</td>
                      <td className="flex flex-wrap gap-2">
                        <button
                          className="btn btn-sm"
                          onClick={() => navigate(`/owner/orders/${o._id}`)}
                        >
                          View details
                        </button>

                        {deliveryAssigned ? (
                          <button
                            className="btn btn-sm bg-purple-300 text-white border-purple-300"
                            title="Delivery already assigned"
                            onClick={() => navigate("/owner/deliveries")}
                          >
                            Assigned Delivery
                          </button>
                        ) : (
                          <button
                            className="btn btn-sm bg-purple-600 hover:bg-purple-700 text-white border-purple-600 disabled:opacity-50 disabled:cursor-not-allowed"
                            disabled={!canAssign}
                            onClick={() => { setDeliveryOrder(o); setDeliveryOpen(true); }}
                            title={canAssign ? "" : "Enabled only for completed orders with delivery mode"}
                          >
                            Assign Delivery
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* reuse the same modal you already have */}
        <AssignDeliveryModal
          open={deliveryOpen}
          onClose={() => setDeliveryOpen(false)}
          order={deliveryOrder}
          needDate={
            deliveryOrder ? (pickNeedDate(deliveryOrder) || null) : null
          }
          onCreated={() => {
            setDeliveryOpen(false);
            // after create, jump to deliveries list
            navigate("/owner/deliveries");
          }}
        />
      </div>
    </div>
  );
}
