// frontend/src/pages/customer/orders/OrderDetail.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  API_BASE,
  getOrder,
  uploadFinalReceipt,
  getCurrentCustomerIdStrict,
  getDeliveryByOrder, // <-- already in your services/api
} from "../../../services/api";

/** Order flow (left → right) */
const ORDER_FLOW = [
  "submitted",
  "confirmed",
  "designing",
  "printing",
  "ready",
  "completed",
  "cancelled",
];

/** Delivery flow (left → right) */
const DELIVERY_FLOW = [
  "pending_dispatch",
  "assigned_to_rider",
  "dispatched",
  "out_for_delivery",
  "arriving_soon",
  "at_location",
  "delivered",
  "cancelled",
];

const ORDER_LABEL = {
  submitted: "Submitted",
  confirmed: "Confirmed",
  designing: "Designing",
  printing: "Printing",
  ready: "Ready",
  completed: "Completed",
  cancelled: "Cancelled",
};
const DELIVERY_LABEL = {
  pending_dispatch: "Pending dispatch",
  assigned_to_rider: "Assigned",
  dispatched: "Dispatched",
  out_for_delivery: "On the way",
  arriving_soon: "Arriving soon",
  at_location: "At location",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export default function OrderDetail() {
  const { id } = useParams();
  const [o, setO] = useState(null);
  const [loading, setLoading] = useState(true);

  // final upload
  const [finalAmt, setFinalAmt] = useState(0);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  // guards
  const [noCustomer, setNoCustomer] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [cid, setCid] = useState(null);

  // delivery (only if delivery mode)
  const [delivery, setDelivery] = useState(null);
  const [loadingDelivery, setLoadingDelivery] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        // must be logged in as a customer
        let customerId;
        try {
          customerId = await getCurrentCustomerIdStrict();
        } catch {
          customerId = null;
        }
        if (!alive) return;

        if (!customerId) {
          setNoCustomer(true);
          return;
        }
        setCid(customerId);

        // load order
        const data = await getOrder(id);
        if (!alive) return;

        if (!data) {
          setO(null);
          return;
        }

        // verify ownership
        const oCustomerId =
          data?.customerId?._id ??
          data?.customerId ??
          data?.quotationId?.customerId?._id ??
          data?.quotationId?.customerId ??
          data?.quotationId?.customer?._id ??
          null;

        if (oCustomerId && String(oCustomerId) !== String(customerId)) {
          setForbidden(true);
          return;
        }

        setO(data);
        setFinalAmt(
          Math.max((data?.totalPrice || 0) - (data?.payments?.advance?.amount || 0), 0)
        );

        // delivery (if applicable)
        if ((data?.deliveryMode || "").toLowerCase() === "delivery") {
          setLoadingDelivery(true);
          try {
            const d = await getDeliveryByOrder(data._id);
            if (alive) setDelivery(d || null);
          } finally {
            if (alive) setLoadingDelivery(false);
          }
        } else {
          setDelivery(null);
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  const isOwner = useMemo(() => {
    const oCustomerId =
      o?.customerId?._id ??
      o?.customerId ??
      o?.quotationId?.customerId?._id ??
      o?.quotationId?.customerId ??
      o?.quotationId?.customer?._id ??
      null;
    return cid && oCustomerId && String(oCustomerId) === String(cid);
  }, [o, cid]);

  const canUploadFinal = useMemo(
    () => isOwner && o && o.status === "ready" && !o?.payments?.final?.receiptUrl,
    [isOwner, o]
  );

  const onUpload = async (e) => {
    e.preventDefault();
    if (!file) return alert("Attach final payment slip");
    try {
      setUploading(true);
      const updated = await uploadFinalReceipt(o._id, {
        amount: Number(finalAmt || 0),
        file,
      });
      setO(updated);
    } catch (err) {
      alert(err?.response?.data?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  // Guarded UI states
  if (!loading && noCustomer) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <div className="text-red-600">Please sign in as a customer to view orders.</div>
        <div className="mt-2">
          <Link to="/login" className="text-indigo-600 hover:underline">
            Go to login
          </Link>
        </div>
      </div>
    );
  }
  if (!loading && forbidden) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        You do not have access to this order.
        <div className="mt-2">
          <Link to="/customer/orders" className="text-indigo-600 hover:underline">
            ← Back to orders
          </Link>
        </div>
      </div>
    );
  }

  if (loading) return <div className="p-6">Loading…</div>;
  if (!o) return <div className="p-6">Not found</div>;

  const adv = o.payments?.advance || {};
  const fin = o.payments?.final || {};

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">
            Order <span className="font-mono">{o.orderNo || ""}</span>
          </h1>
          <Link to="/customer/orders" className="text-indigo-600 hover:underline">
            ← Back to orders
          </Link>
        </div>

        {/* Summary + Payment */}
        <div className="grid gap-6 md:grid-cols-2">
          <Card title="Order Summary">
            <Item label="Quotation #" value={o.quotationId?.quotationNo} />
            <Item label="Product" value={o.productId?.productName} />
            <Item label="Total" value={`Rs. ${Number(o.totalPrice || 0).toLocaleString()}`} />
            <Item
              label="Delivery"
              value={
                (o.deliveryMode || "") === "delivery"
                  ? `Delivery — ${o.deliveryAddress || "-"}`
                  : "Pickup at shop"
              }
            />
            <Item label="Status" value={ORDER_LABEL[o.status] || o.status} />
          </Card>

          <Card title="Payment">
            <div className="text-sm">
              <SectionLabel>Advance</SectionLabel>
              <div>Amount: Rs. {Number(adv.amount ?? 0).toLocaleString()}</div>
              <div>Verified: {adv.verified ? "Yes" : "No"}</div>
              {adv.receiptUrl && (
                <a
                  className="text-indigo-600 hover:underline"
                  href={`${API_BASE}${adv.receiptUrl}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View receipt
                </a>
              )}

              <div className="h-px my-3 bg-gray-200" />

              <SectionLabel>Final</SectionLabel>
              <div>Amount: Rs. {Number(fin.amount ?? 0).toLocaleString()}</div>
              <div>Verified: {fin.verified ? "Yes" : "No"}</div>
              {fin.receiptUrl && (
                <a
                  className="text-indigo-600 hover:underline"
                  href={`${API_BASE}${fin.receiptUrl}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View receipt
                </a>
              )}
            </div>
          </Card>
        </div>

        {/* Order Timeline */}
        <Card title="Order Timeline">
          <Stepper
            steps={ORDER_FLOW}
            labels={ORDER_LABEL}
            current={o.status}
            color="indigo"
          />
        </Card>

        {/* Delivery Timeline (only if delivery mode) */}
        <Card title="Delivery">
          {(o.deliveryMode || "") !== "delivery" ? (
            <div className="text-gray-600">Pickup at shop.</div>
          ) : loadingDelivery ? (
            <div>Loading delivery…</div>
          ) : !delivery ? (
            <div className="text-gray-600">Not assigned yet.</div>
          ) : (
            <div className="space-y-4">
              <Stepper
                steps={DELIVERY_FLOW}
                labels={DELIVERY_LABEL}
                current={delivery.status}
                color="emerald"
              />

              <div className="grid gap-4 md:grid-cols-2 text-sm">
                <Info label="Address" value={delivery.address || "-"} />
                <Info
                  label="Delivery date"
                  value={
                    delivery.deliveryDate
                      ? new Date(delivery.deliveryDate).toLocaleDateString()
                      : "—"
                  }
                />
                <Info label="Driver" value={delivery.assignedTo?.name || "-"} />
                <Info
                  label="Dispatched at"
                  value={
                    delivery.dispatchDate
                      ? new Date(delivery.dispatchDate).toLocaleString()
                      : "—"
                  }
                />
                <Info
                  label="Delivered at"
                  value={
                    delivery.completedAt
                      ? new Date(delivery.completedAt).toLocaleString()
                      : "—"
                  }
                />
                <Info
                  label="Distance"
                  value={
                    delivery.distanceKm ? `${Number(delivery.distanceKm).toFixed(1)} km` : "—"
                  }
                />
                {delivery.note ? (
                  <div className="md:col-span-2">
                    <div className="text-gray-600">Note</div>
                    <div className="mt-1 p-3 rounded-lg bg-gray-50">{delivery.note}</div>
                  </div>
                ) : null}
                {delivery.status === "cancelled" && (
                  <div className="md:col-span-2">
                    <div className="text-red-700 font-medium mb-1">Cancelled</div>
                    <div className="p-3 rounded-lg bg-red-50">
                      <div>
                        <span className="font-medium">Reason:</span>{" "}
                        {delivery.cancelReason || "-"}
                      </div>
                      {delivery.cancelNote && <div className="mt-1">{delivery.cancelNote}</div>}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>

        {/* Upload final when ready (owner only) */}
        {canUploadFinal && (
          <form onSubmit={onUpload} className="bg-white shadow rounded-2xl p-6 space-y-3">
            <div className="font-semibold">Upload Final Payment</div>
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label className="block text-sm font-medium mb-1">Final Amount</label>
                <input
                  type="number"
                  min={0}
                  className="w-full border rounded-lg p-2.5"
                  value={finalAmt}
                  onChange={(e) => setFinalAmt(e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium mb-1">Final Slip</label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                disabled={uploading}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {uploading ? "Uploading…" : "Submit Final Payment"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* ---------- UI bits ---------- */

function Card({ title, children }) {
  return (
    <div className="bg-white shadow rounded-2xl p-6">
      <div className="font-semibold mb-3">{title}</div>
      {children}
    </div>
  );
}
function Item({ label, value }) {
  return (
    <div className="flex text-sm justify-between py-1">
      <div className="text-gray-600">{label}</div>
      <div className="font-medium">{value ?? "—"}</div>
    </div>
  );
}
function Info({ label, value }) {
  return (
    <div>
      <div className="text-gray-600">{label}</div>
      <div className="font-medium mt-0.5">{value ?? "—"}</div>
    </div>
  );
}
function SectionLabel({ children }) {
  return <div className="font-medium mb-1">{children}</div>;
}

/**
 * Stepper – horizontal pill + connector stepper.
 * Every step up to and including the current one is colored.
 * color: "indigo" | "emerald"
 */
function Stepper({ steps, labels, current, color = "indigo" }) {
  const idx = steps.findIndex((s) => s === current);
  const activeIdx = idx < 0 ? -1 : idx;
  const doneColor =
    color === "emerald"
      ? "bg-emerald-600 text-white"
      : "bg-indigo-600 text-white";
  const borderDone =
    color === "emerald" ? "bg-emerald-200" : "bg-indigo-200";

  return (
    <div className="relative">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {steps.map((s, i) => {
          const passed = activeIdx >= i && activeIdx !== -1;
          const pill = passed
            ? `px-3 py-1 rounded-full text-xs ${doneColor}`
            : "px-3 py-1 rounded-full text-xs bg-gray-200 text-gray-700";
        return (
          <div key={s} className="flex items-center">
            <span className={pill}>{labels[s] || s}</span>
            {i < steps.length - 1 && (
              <span
                className={`mx-2 h-1 w-10 rounded ${passed ? borderDone : "bg-gray-200"}`}
              />
            )}
          </div>
        );
        })}
      </div>
    </div>
  );
}
