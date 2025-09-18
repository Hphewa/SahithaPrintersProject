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
  cancelled: ["submitted"], // ← reopen path matches backend
};

// 🔒 Manager can save ONLY at: submitted, ready, cancelled
// (confirmed + designing + printing are locked; completed is naturally locked)
const SAVE_ENABLED_AT = new Set(["submitted", "ready", "cancelled"]);

function rehydrate(next, prev) {
  const out = { ...next };
  const keep = (k) => { if (!out[k] || typeof out[k] !== "object") out[k] = prev[k]; };
  keep("customerId"); keep("productId"); keep("quotationId");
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
      } finally { setLoading(false); }
    })();
  }, [id]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (!o) return <div className="p-6">Not found</div>;

  const adv = o.payments?.advance || {};
  const fin = o.payments?.final || {};
  const isPickup = String(o.deliveryMode) === "pickup";

  // 💰 Always-visible amounts
  const expectedAdvance = Number(adv?.amount || 0);
  const expectedFinal = Math.max(0, Number(o.totalPrice || 0) - expectedAdvance);

  // ----- UI guards / enables -----
  const canVerifyAdvance = o.status === "submitted"; // disable after confirm
  // READY + (pickup OR has slip)
  const canVerifyFinal   = o.status === "ready" && (isPickup || !!fin?.receiptUrl);
  const canSaveProgress  = SAVE_ENABLED_AT.has(String(o.status)) && (ALLOWED[o.status] || []).length > 0;
  const lockProgressUI   = !canSaveProgress; // also freezes the select

  const tryingToConfirm  = nextStatus === "confirmed";
  const tryingToComplete = nextStatus === "completed";

  const customerName =
    (o.customerId?.first_name || "") +
    (o.customerId?.last_name ? ` ${o.customerId.last_name}` : "") ||
    o.customerId?.name || o.customerId?.email || "—";

  // ----- Actions -----
  const onUpdate = async () => {
    if (!canSaveProgress) return;

    if (tryingToConfirm) {
      if (!adv.verified) {
        alert("You must verify the ADVANCE payment before confirming.");
        return;
      }
      if (!window.confirm("Confirm this order? This will lock advance verification.")) {
        return;
      }
    }
    if (tryingToComplete) {
      if (!fin.verified) {
        alert("You must verify the FINAL payment before completing.");
        return;
      }
      const ok = window.confirm(
        [
          "Mark this order as COMPLETED?",
          "",
          "This action is permanent and cannot be undone.",
          "You will not be able to move the order back to a previous stage.",
        ].join("\n")
      );
      if (!ok) return;
    }

    try {
      const updated = await updateOrderStatus(o._id, { nextStatus, managerNote: note });
      const hydrated = rehydrate(updated, o);
      setO(hydrated);
      setNextStatus(ALLOWED[hydrated.status]?.[0] || "");
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update");
    }
  };

  const onVerify = async (kind, verified) => {
    if (kind === "advance" && !canVerifyAdvance) {
      alert("Advance can only be (un)verified while the order is SUBMITTED.");
      return;
    }
    if (kind === "final" && !canVerifyFinal) {
      const msg = isPickup
        ? "Final can be verified only when the order is READY."
        : "Final can only be (un)verified when the order is READY and the slip is uploaded.";
      alert(msg);
      return;
    }
    try {
      const updated = await verifyOrderPayment(o._id, { kind, verified });
      setO(rehydrate(updated, o));
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to verify payment");
    }
  };

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Order {o.orderNo || ""}</h1>
        <Link to="/order-manager/orders" className="text-indigo-600 hover:underline">← Back to orders</Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Request">
          <Item label="Customer" value={customerName} />
          <Item label="Product" value={o.productId?.productName || "—"} />
          <Item label="Total" value={`Rs. ${o.totalPrice ?? 0}`} />
          <Item label="Delivery" value={o.deliveryMode === "delivery" ? `Delivery — ${o.deliveryAddress || "-"}` : "Pickup"} />
          <Item label="Status" value={o.status} />
        </Card>

        <Card title="Payments">
          <Section title="Advance">
            {/* Always show expected advance amount */}
            <Row k="Amount"   v={`Rs. ${expectedAdvance}`} />
            <Row k="Verified" v={adv.verified ? "Yes" : "No"} />
            {adv.receiptUrl && (
              <a className="text-indigo-600 hover:underline" href={`${API_BASE}${adv.receiptUrl}`} target="_blank" rel="noreferrer">
                View receipt
              </a>
            )}
            <div className="mt-2">
              <button
                className={`px-3 py-1 rounded mr-2 ${canVerifyAdvance ? "bg-emerald-600 text-white" : "bg-gray-200 text-gray-500 cursor-not-allowed"}`}
                disabled={!canVerifyAdvance}
                onClick={() => onVerify("advance", true)}
                title={canVerifyAdvance ? "" : "Disabled after confirmation"}
              >
                Mark Verified
              </button>
              <button
                className={`px-3 py-1 rounded ${canVerifyAdvance ? "bg-gray-300" : "bg-gray-200 text-gray-500 cursor-not-allowed"}`}
                disabled={!canVerifyAdvance}
                onClick={() => onVerify("advance", false)}
                title={canVerifyAdvance ? "" : "Disabled after confirmation"}
              >
                Unverify
              </button>
            </div>
          </Section>

          <div className="h-px my-3 bg-gray-200" />

          <Section title="Final">
            {/* Always show expected final = total - advance */}
            <Row k="Amount"   v={`Rs. ${expectedFinal}`} />
            <Row k="Verified" v={fin.verified ? "Yes" : "No"} />
            {fin.receiptUrl ? (
              <a className="text-indigo-600 hover:underline" href={`${API_BASE}${fin.receiptUrl}`} target="_blank" rel="noreferrer">
                View receipt
              </a>
            ) : (
              <div className="text-sm text-gray-600">
                {isPickup
                  ? "Cash on pickup — receipt not required for verification."
                  : "Awaiting customer upload"}
              </div>
            )}
            <div className="mt-2">
              <button
                className={`px-3 py-1 rounded mr-2 ${canVerifyFinal ? "bg-emerald-600 text-white" : "bg-gray-200 text-gray-500 cursor-not-allowed"}`}
                disabled={!canVerifyFinal}
                onClick={() => onVerify("final", true)}
                title={
                  canVerifyFinal
                    ? ""
                    : isPickup
                      ? "Enabled when order is READY."
                      : "Enabled when READY and slip uploaded"
                }
              >
                Mark Verified
              </button>
              <button
                className={`px-3 py-1 rounded ${canVerifyFinal ? "bg-gray-300" : "bg-gray-200 text-gray-500 cursor-not-allowed"}`}
                disabled={!canVerifyFinal}
                onClick={() => onVerify("final", false)}
                title={
                  canVerifyFinal
                    ? ""
                    : isPickup
                      ? "Enabled when order is READY."
                      : "Enabled when READY and slip uploaded"
                }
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
              className={`w-full border rounded p-2 ${lockProgressUI ? "bg-gray-100 text-gray-500 cursor-not-allowed" : ""}`}
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value)}
              disabled={lockProgressUI}
              title={
                lockProgressUI
                  ? "Changes are locked while in confirmed/designing/printing/completed."
                  : ""
              }
            >
              {(ALLOWED[o.status] || []).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm mb-1">Manager Note</label>
            <input
              className="w-full border rounded p-2"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Any note for this transition"
            />
            {lockProgressUI && (
              <div className="mt-2 text-xs text-gray-500">
                Status changes are disabled at this stage. Workers/Owner progress the job; you can complete it once it reaches <b>ready</b>.
              </div>
            )}
          </div>
        </div>
        <button
          className={`mt-3 px-4 py-2 rounded ${
            canSaveProgress
              ? "bg-indigo-600 text-white hover:bg-indigo-700"
              : "bg-gray-200 text-gray-500 cursor-not-allowed"
          }`}
          disabled={!canSaveProgress}
          onClick={onUpdate}
          title={
            canSaveProgress
              ? ""
              : "Status changes are disabled during confirmed/designing/printing/completed stages."
          }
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
