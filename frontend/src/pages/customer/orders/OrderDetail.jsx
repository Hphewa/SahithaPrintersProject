// frontend/src/pages/customer/orders/OrderDetail.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  API_BASE,
  getOrder,
  uploadFinalReceipt,
  getCurrentCustomerIdStrict,
  getDeliveryByOrder,
} from "../../../services/api";

/* ===== Brand palette (match the rest of the app) ===== */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const WHITE = "#FFFFFF";

/** Order flow (left → right)
 *  ⛔️ removed "cancelled" so it never appears on the timeline.
 */
const ORDER_FLOW = [
  "submitted",
  "confirmed",
  "designing",
  "printing",
  "ready",
  "completed",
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

/* Small helper to color a status badge nicely */
const orderStatusTone = (status = "") => {
  switch (status) {
    case "submitted":
      return "bg-blue-50 text-blue-700 ring-blue-200";
    case "confirmed":
      return "bg-blue-100 text-blue-800 ring-blue-200";
    case "designing":
      return "bg-sky-50 text-sky-700 ring-sky-200";
    case "printing":
      return "bg-blue-50 text-blue-700 ring-blue-200";
    case "ready":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "completed":
      return "bg-emerald-100 text-emerald-800 ring-emerald-200";
    case "cancelled":
      return "bg-red-50 text-red-700 ring-red-200";
    default:
      return "bg-gray-100 text-gray-700 ring-gray-200";
  }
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
          Math.max(
            (data?.totalPrice || 0) - (data?.payments?.advance?.amount || 0),
            0
          )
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

  // ✅ allow upload when READY and (no slip) OR (explicitly Unverified by manager)
  const canUploadFinal = useMemo(() => {
    if (!isOwner || !o) return false;
    if (o.status !== "ready") return false;
    const fin = o.payments?.final || {};
    if (!fin.receiptUrl) return true;         // first submission allowed
    return fin.verified === false;            // replacement ONLY after manager unverified
  }, [isOwner, o]);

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
        <div className="text-red-600">
          Please sign in as a customer to view orders.
        </div>
        <div className="mt-2">
          <Link to="/login" className="text-blue-600 hover:underline">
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
          <Link
            to="/customer/orders"
            className="text-blue-600 hover:underline"
          >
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

  // ✨ Re-order deep link (same flow used in OrderList)
  const qid = o.quotationId?._id || o.quotationId;
  const reorderHref = qid
    ? `/customer/orders/new?quotationId=${qid}&reorder=1`
    : null;

  const statusPill = orderStatusTone(o.status);

  return (
    <div className="min-h-screen" style={{ background: CLOUD }}>
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {/* Header */}
        <div
          className="rounded-2xl p-5 shadow-sm"
          style={{ background: WHITE }}
        >
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold" style={{ color: NAVY }}>
                Order <span className="font-mono">{o.orderNo || ""}</span>
              </h1>
              <div className="mt-2">
                <span
                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs ring-1 ${statusPill}`}
                >
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-current opacity-70" />
                  {ORDER_LABEL[o.status] || o.status}
                </span>
              </div>
            </div>
            <Link
              to="/customer/orders"
              className="hover:underline text-sm"
              style={{ color: NAVY }}
            >
              ← Back to orders
            </Link>
          </div>
        </div>

        {/* If cancelled, show a descriptive banner with reorder CTA */}
        {o.status === "cancelled" && (
          <div className="rounded-2xl border p-4 bg-red-50 border-red-200 text-red-800">
            <div className="font-semibold">This order was cancelled.</div>
            <div className="text-sm mt-1">
              {o.managerNote?.trim() ? (
                <>
                  Reason from manager:{" "}
                  <span className="font-medium whitespace-pre-wrap">
                    {o.managerNote}
                  </span>
                </>
              ) : (
                "No reason was provided."
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {/* ✅ Re-order deep link */}
              {reorderHref && (
                <Link
                  to={reorderHref}
                  className="px-3 py-1.5 rounded bg-red-600 text-white hover:opacity-90"
                >
                  Re-order
                </Link>
              )}
              {/* Deep link to same product (if route exists) */}
              {o.productId?._id && (
                <Link
                  to={`/products/${o.productId._id}`}
                  className="px-3 py-1.5 rounded border border-red-300 text-red-700 hover:bg-red-100"
                >
                  View this product
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Summary + Payment */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Order Summary">
            <Item label="Quotation #" value={o.quotationId?.quotationNo} />
            <Item label="Product" value={o.productId?.productName} />
            <Item
              label="Total"
              value={`Rs. ${Number(o.totalPrice || 0).toLocaleString()}`}
            />
            <Item
              label="Delivery"
              value={
                (o.deliveryMode || "") === "delivery"
                  ? `Delivery — ${o.deliveryAddress || "-"}`
                  : "Pickup at shop"
              }
            />
            <Item label="Status" value={ORDER_LABEL[o.status] || o.status} />

            {/* Manager note (show only when present) */}
            {o.managerNote?.trim() && (
              <div className="mt-3 p-3 rounded-lg bg-gray-50 border text-sm">
                <div className="text-gray-600">Manager note</div>
                <div className="mt-1 font-medium whitespace-pre-wrap">
                  {o.managerNote}
                </div>
              </div>
            )}
          </Card>

          <Card title="Payment">
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Advance */}
              <div className="rounded-xl border p-4">
                <SectionHeader>Advance</SectionHeader>
                <KV
                  label="Amount"
                  value={`Rs. ${Number(adv.amount ?? 0).toLocaleString()}`}
                />
                <KV
                  label="Verified"
                  value={
                    <Badge tone={adv.verified ? "ok" : "warn"}>
                      {adv.verified ? "Yes" : "No"}
                    </Badge>
                  }
                />
                {adv.receiptUrl && (
                  <a
                    className="text-blue-600 hover:underline mt-2 inline-block text-sm"
                    href={`${API_BASE}${adv.receiptUrl}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View receipt
                  </a>
                )}
              </div>

              {/* Final */}
              <div className="rounded-xl border p-4">
                <SectionHeader>Final</SectionHeader>
                <KV
                  label="Amount"
                  value={`Rs. ${Number(fin.amount ?? 0).toLocaleString()}`}
                />
                <KV
                  label="Verified"
                  value={
                    <Badge
                      tone={
                        fin.verified === true
                          ? "ok"
                          : fin.verified === false
                          ? "bad"
                          : fin?.receiptUrl
                          ? "warn" // pending
                          : "muted" // no slip yet
                      }
                    >
                      {fin.verified === true
                        ? "Yes"
                        : fin.verified === false
                        ? "No"
                        : fin?.receiptUrl
                        ? "Pending"
                        : "—"}
                    </Badge>
                  }
                />
                {fin.receiptUrl && (
                  <a
                    className="text-blue-600 hover:underline mt-2 inline-block text-sm"
                    href={`${API_BASE}${fin.receiptUrl}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View receipt
                  </a>
                )}
              </div>
            </div>

            {/* Micro-hint when cancelled */}
            {o.status === "cancelled" && (
              <div className="mt-2 text-xs text-red-600">
                Order is cancelled — payments can’t be verified.
              </div>
            )}
          </Card>
        </div>

        {/* Order Timeline (hide when cancelled) */}
        {o.status !== "cancelled" ? (
          <Card title="Order Timeline">
            <FancyStepper
              steps={ORDER_FLOW}
              labels={ORDER_LABEL}
              current={o.status}
              color="blue"
            />
          </Card>
        ) : (
          <Card title="Order Status">
            <div className="flex items-center gap-3 text-red-700">
              <CrossIcon />
              <div className="font-medium">Order is cancelled.</div>
            </div>
            <div className="mt-2 text-sm text-gray-700">
              Need it again?{" "}
              {reorderHref ? (
                <Link
                  to={reorderHref}
                  className="text-blue-700 hover:underline"
                >
                  Re-order this job
                </Link>
              ) : (
                <span className="text-gray-500">Re-order link unavailable</span>
              )}
              .
            </div>
          </Card>
        )}

        {/* Delivery */}
        <Card title="Delivery">
          {(o.deliveryMode || "") !== "delivery" ? (
            <div
              className="rounded-xl border p-4 bg-white"
              style={{ borderColor: CLOUD }}
            >
              <div className="text-gray-700">
                <span className="font-medium" style={{ color: NAVY }}>
                  Pickup at shop:
                </span>{" "}
                We’ll notify you once your order is ready. Bring your order
                number <span className="font-mono">{o.orderNo || ""}</span> to
                collect it from{" "}
                <span className="font-medium">
                  Sahitha Printers (Pannipitiya)
                </span>
                .
              </div>
            </div>
          ) : loadingDelivery ? (
            <div>Loading delivery…</div>
          ) : !delivery ? (
            <div className="text-gray-600">Not assigned yet.</div>
          ) : (
            <div className="space-y-5">
              <FancyStepper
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
                    delivery.distanceKm
                      ? `${Number(delivery.distanceKm).toFixed(1)} km`
                      : "—"
                  }
                />

                {delivery.note ? (
                  <div className="md:col-span-2">
                    <div className="text-gray-600">Note</div>
                    <div className="mt-1 p-3 rounded-lg bg-gray-50">
                      {delivery.note}
                    </div>
                  </div>
                ) : null}

                {delivery.status === "cancelled" && (
                  <div className="md:col-span-2">
                    <div className="text-red-700 font-medium mb-1">
                      Cancelled
                    </div>
                    <div className="p-3 rounded-lg bg-red-50">
                      <div>
                        <span className="font-medium">Reason:</span>{" "}
                        {delivery.cancelReason || "-"}
                      </div>
                      {delivery.cancelNote && (
                        <div className="mt-1">{delivery.cancelNote}</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>

        {/* Upload / Replace final when READY & allowed */}
        {canUploadFinal && (
          <form
            onSubmit={onUpload}
            className="shadow rounded-2xl p-6 space-y-3"
            style={{ background: WHITE }}
          >
            <div className="font-semibold" style={{ color: NAVY }}>
              {fin?.receiptUrl && fin?.verified === false
                ? "Replace Final Payment Slip"
                : "Upload Final Payment"}
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label
                  className="block text-sm font-medium mb-1"
                  style={{ color: NAVY }}
                >
                  Final Amount
                </label>
                <input
                  type="number"
                  min={0}
                  className="w-full border rounded-lg p-2.5"
                  value={finalAmt}
                  onChange={(e) => setFinalAmt(e.target.value)}
                  readOnly
                />
              </div>
              <div className="md:col-span-2">
                <label
                  className="block text-sm font-medium mb-1"
                  style={{ color: NAVY }}
                >
                  {fin?.receiptUrl && fin?.verified === false
                    ? "New Final Slip"
                    : "Final Slip"}
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
                {fin?.receiptUrl && fin?.verified === false && (
                  <div className="text-xs text-gray-500 mt-1">
                    The previous slip was <b>marked Unverified</b>. Uploading a
                    new slip will set status to <b>Pending</b>.
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end">
              <button
                disabled={uploading}
                className="px-4 py-2 rounded-lg text-white hover:opacity-90 disabled:opacity-50"
                style={{ background: NAVY }}
              >
                {uploading
                  ? "Uploading…"
                  : fin?.receiptUrl && fin?.verified === false
                  ? "Replace Slip"
                  : "Submit Final Payment"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* ---------- UI bits (presentation only; no logic changes) ---------- */
function Card({ title, children }) {
  return (
    <div className="shadow rounded-2xl p-6" style={{ background: WHITE }}>
      <div className="flex items-center justify-between mb-3">
        <div className="font-semibold" style={{ color: NAVY }}>
          {title}
        </div>
      </div>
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
function KV({ label, value }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-gray-600">{label}</span>
      <span className="font-medium">{value}</span>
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
function SectionHeader({ children }) {
  return (
    <div className="font-medium mb-2" style={{ color: NAVY }}>
      {children}
    </div>
  );
}
function Badge({ tone = "ok", children }) {
  const map = {
    ok: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    warn: "bg-amber-50 text-amber-700 ring-amber-200",
    bad: "bg-red-50 text-red-700 ring-red-200",
    muted: "bg-gray-100 text-gray-700 ring-gray-200",
  };
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-xs ring-1 ${
        map[tone] || map.muted
      }`}
    >
      {children}
    </span>
  );
}

/**
 * FancyStepper – modern, attractive horizontal stepper.
 * - Circles w/ check for completed
 * - Pulsing dot for current
 * - Subtle progress bar underneath
 * - Tooltips on hover (labels)
 * color: "blue" | "emerald"
 */
function FancyStepper({ steps, labels, current, color = "blue" }) {
  const idx = steps.findIndex((s) => s === current);
  const activeIdx = idx < 0 ? -1 : idx;

  const theme =
    color === "emerald"
      ? {
          bar: "bg-emerald-100",
          barFill: "bg-emerald-500",
          circleDone: "bg-emerald-600 text-white",
          circleTodo: "bg-gray-200 text-gray-600",
          circleCurrentRing: "ring-2 ring-emerald-300",
          label: "text-emerald-800",
        }
      : {
          bar: "bg-blue-100",
          barFill: "bg-blue-600",
          circleDone: "bg-blue-600 text-white",
          circleTodo: "bg-gray-200 text-gray-600",
          circleCurrentRing: "ring-2 ring-blue-300",
          label: "text-blue-800",
        };

  const progress =
    activeIdx <= 0 ? 0 : Math.min(100, (activeIdx / (steps.length - 1)) * 100);

  return (
    <div className="relative">
      {/* progress bar */}
      <div
        className={`absolute left-0 right-0 top-5 h-1 rounded ${theme.bar}`}
      />
      <div
        className={`absolute left-0 top-5 h-1 rounded ${theme.barFill}`}
        style={{ width: `${progress}%` }}
      />

      {/* steps */}
      <div className="relative flex items-center justify-between gap-2 overflow-x-auto pb-2">
        {steps.map((s, i) => {
          const passed = activeIdx > i;
          const isCurrent = activeIdx === i;

          return (
            <div key={s} className="flex flex-col items-center shrink-0 w-28">
              {/* circle */}
              <div
                className={[
                  "w-10 h-10 rounded-full flex items-center justify-center transition",
                  passed ? theme.circleDone : theme.circleTodo,
                  isCurrent ? theme.circleCurrentRing : "",
                ].join(" ")}
                title={labels[s] || s}
              >
                {passed && !isCurrent ? (
                  <CheckIcon />
                ) : isCurrent ? (
                  <span className="relative flex h-2.5 w-2.5">
                    <span
                      className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                      style={{
                        background: color === "emerald" ? "#059669" : "#2563eb",
                      }}
                    />
                    <span
                      className="relative inline-flex rounded-full h-2.5 w-2.5"
                      style={{
                        background: color === "emerald" ? "#059669" : "#2563eb",
                      }}
                    />
                  </span>
                ) : (
                  <span className="text-xs font-medium">{i + 1}</span>
                )}
              </div>
              {/* label */}
              <div
                className={`mt-2 text-[11px] text-center font-medium ${theme.label}`}
              >
                {labels[s] || s}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* icons */
function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor">
      <path
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5 12l4 4L19 6"
      />
    </svg>
  );
}
function CrossIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor">
      <path strokeWidth="2.2" strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
