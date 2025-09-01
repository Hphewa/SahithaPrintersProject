// frontend/src/pages/orderManager/orders/OMOrderDetail.jsx
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { API_BASE, getOrder, updateOrderStatus, verifyOrderPayment } from "../../../services/api";

const ALLOWED = {
  submitted: ["confirmed","cancelled"],
  confirmed: ["designing","cancelled"],
  designing: ["printing","cancelled"],
  printing:  ["ready","cancelled"],
  ready:     ["completed","cancelled"],
  completed: [],
  cancelled: [],
};

// If the backend returns bare ids after updates, keep the populated objects we already had
function rehydrate(next, prev) {
  const out = { ...next };

  const keepPopulated = (key) => {
    const v = out[key];
    // If missing or an id-like primitive, reuse the previous populated doc
    if (!v || typeof v !== "object") out[key] = prev[key];
  };

  keepPopulated("customerId");
  keepPopulated("productId");
  keepPopulated("quotationId");

  return out;
}

export default function OMOrderDetail() {
  const { id } = useParams();
  const [o, setO] = useState(null);
  const [loading, setLoading] = useState(true);

  const [nextStatus, setNextStatus] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await getOrder(id);
        setO(data);
        setNextStatus(ALLOWED[data.status]?.[0] || "");
        setNote(data.managerNote || "");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const onUpdate = async () => {
    try {
      // ETA removed: only send nextStatus + managerNote
      const updated = await updateOrderStatus(o._id, { nextStatus, managerNote: note });
      const hydrated = rehydrate(updated, o);
      setO(hydrated);
      setNextStatus(ALLOWED[hydrated.status]?.[0] || "");
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update");
    }
  };

  const onVerify = async (kind, verified) => {
    try {
      const updated = await verifyOrderPayment(o._id, { kind, verified });
      setO(rehydrate(updated, o));
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to verify payment");
    }
  };

  if (loading) return <div className="p-6">Loading…</div>;
  if (!o) return <div className="p-6">Not found</div>;

  const adv = o.payments?.advance || {};
  const fin = o.payments?.final || {};

  const customerName =
    (o.customerId?.first_name || "") +
    (o.customerId?.last_name ? ` ${o.customerId.last_name}` : "") ||
    o.customerId?.name ||
    o.customerId?.email ||
    "—";

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Order {o.orderNo || ""}</h1>
        <Link to="/order-manager/orders" className="text-indigo-600 hover:underline">
          ← Back to orders
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Request">
          <Item label="Customer" value={customerName} />
          <Item label="Product" value={o.productId?.productName || "—"} />
          <Item label="Total" value={`Rs. ${o.totalPrice ?? 0}`} />
          <Item
            label="Delivery"
            value={
              o.deliveryMode === "delivery"
                ? `Delivery — ${o.deliveryAddress || "-"}`
                : "Pickup"
            }
          />
          <Item label="Status" value={o.status} />
          {/* ETA removed */}
        </Card>

        <Card title="Payments">
          <Section title="Advance">
            <Row k="Amount" v={`Rs. ${adv.amount ?? 0}`} />
            <Row k="Verified" v={adv.verified ? "Yes" : "No"} />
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
            <div className="mt-2">
              <button
                className="px-3 py-1 rounded bg-emerald-600 text-white mr-2"
                onClick={() => onVerify("advance", true)}
              >
                Mark Verified
              </button>
              <button
                className="px-3 py-1 rounded bg-gray-300"
                onClick={() => onVerify("advance", false)}
              >
                Unverify
              </button>
            </div>
          </Section>

          <div className="h-px my-3 bg-gray-200" />

          <Section title="Final">
            <Row k="Amount" v={`Rs. ${fin.amount ?? 0}`} />
            <Row k="Verified" v={fin.verified ? "Yes" : "No"} />
            {fin.receiptUrl ? (
              <a
                className="text-indigo-600 hover:underline"
                href={`${API_BASE}${fin.receiptUrl}`}
                target="_blank"
                rel="noreferrer"
              >
                View receipt
              </a>
            ) : (
              <div className="text-sm text-gray-600">Awaiting customer upload</div>
            )}
            <div className="mt-2">
              <button
                className="px-3 py-1 rounded bg-emerald-600 text-white mr-2"
                onClick={() => onVerify("final", true)}
              >
                Mark Verified
              </button>
              <button
                className="px-3 py-1 rounded bg-gray-300"
                onClick={() => onVerify("final", false)}
              >
                Unverify
              </button>
            </div>
          </Section>
        </Card>
      </div>

      <Card title="Progress">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="md:col-span-1">
            <label className="block text-sm mb-1">Next Status</label>
            <select
              className="w-full border rounded p-2"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value)}
            >
              {(ALLOWED[o.status] || []).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          {/* ETA input removed */}
          <div className="md:col-span-2">
            <label className="block text-sm mb-1">Manager Note</label>
            <input
              className="w-full border rounded p-2"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>
        <button
          className="mt-3 px-4 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
          onClick={onUpdate}
        >
          Save Progress
        </button>
      </Card>
    </div>
  );
}

function Card({ title, children }) {
  return (
    <div className="border rounded p-4">
      <div className="font-semibold mb-2">{title}</div>
      {children}
    </div>
  );
}
function Item({ label, value }) {
  return (
    <div className="flex text-sm justify-between py-1">
      <div className="text-gray-600">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
function Section({ title, children }) {
  return (
    <div className="text-sm">
      <div className="font-medium">{title}</div>
      {children}
    </div>
  );
}
function Row({ k, v }) {
  return (
    <div className="flex justify-between">
      <div className="text-gray-600">{k}</div>
      <div className="font-medium">{v}</div>
    </div>
  );
}
