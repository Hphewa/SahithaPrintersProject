// frontend/src/pages/customer/orders/OrderDetail.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  API_BASE,
  getOrder,
  uploadFinalReceipt,
  getCurrentCustomerIdStrict, // ✅ require logged-in customer
} from "../../../services/api";

const FLOW = ["submitted","confirmed","designing","printing","ready","completed","cancelled"];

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

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        // 1) must be logged in as a customer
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

        // 2) load order
        const data = await getOrder(id);
        if (!alive) return;

        if (!data) {
          setO(null);
          return;
        }

        // 3) verify ownership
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
        setFinalAmt(Math.max((data?.totalPrice || 0) - (data?.payments?.advance?.amount || 0), 0));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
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
      const updated = await uploadFinalReceipt(o._id, { amount: Number(finalAmt || 0), file });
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
      <div className="p-6">
        <div className="text-red-600">Please sign in as a customer to view orders.</div>
        <div className="mt-2">
          <Link to="/login" className="text-indigo-600 hover:underline">Go to login</Link>
        </div>
      </div>
    );
  }
  if (!loading && forbidden) {
    return (
      <div className="p-6">
        You do not have access to this order.
        <div className="mt-2">
          <Link to="/customer/orders" className="text-indigo-600 hover:underline">← Back to orders</Link>
        </div>
      </div>
    );
  }

  if (loading) return <div className="p-6">Loading…</div>;
  if (!o) return <div className="p-6">Not found</div>;

  const adv = o.payments?.advance || {};
  const fin = o.payments?.final || {};

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Order {o.orderNo || ""}</h1>
        <Link to="/customer/orders" className="text-indigo-600 hover:underline">← Back to orders</Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Summary">
          <Item label="Quotation #" value={o.quotationId?.quotationNo} />
          <Item label="Product" value={o.productId?.productName} />
          <Item label="Total" value={`Rs. ${o.totalPrice}`} />
          <Item label="Delivery" value={o.deliveryMode === "delivery" ? `Delivery — ${o.deliveryAddress || "-"}` : "Pickup"} />
          <Item label="Status" value={o.status} />
          <Item label="ETA" value={o.etaDate ? new Date(o.etaDate).toLocaleDateString() : "—"} />
        </Card>

        <Card title="Payment">
          <div className="text-sm">
            <div className="font-medium mb-1">Advance</div>
            <div>Amount: Rs. {adv.amount ?? 0}</div>
            <div>Verified: {adv.verified ? "Yes" : "No"}</div>
            {adv.receiptUrl && <a className="text-indigo-600 hover:underline" href={`${API_BASE}${adv.receiptUrl}`} target="_blank" rel="noreferrer">View receipt</a>}
            <div className="h-px my-3 bg-gray-200" />
            <div className="font-medium mb-1">Final</div>
            <div>Amount: Rs. {fin.amount ?? 0}</div>
            <div>Verified: {fin.verified ? "Yes" : "No"}</div>
            {fin.receiptUrl && <a className="text-indigo-600 hover:underline" href={`${API_BASE}${fin.receiptUrl}`} target="_blank" rel="noreferrer">View receipt</a>}
          </div>
        </Card>
      </div>

      {/* Timeline */}
      <Card title="Order Timeline">
        <div className="flex flex-wrap gap-2">
          {FLOW.map((s) => (
            <span
              key={s}
              className={`px-3 py-1 rounded-full text-xs ${s===o.status ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-700"}`}
            >
              {s}
            </span>
          ))}
        </div>
      </Card>

      {/* Upload final when ready (owner only) */}
      {canUploadFinal && (
        <form onSubmit={onUpload} className="border rounded p-4 space-y-3">
          <div className="font-semibold">Upload Final Payment</div>
          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label className="block text-sm font-medium mb-1">Final Amount</label>
              <input
                type="number"
                min={0}
                className="w-full border rounded p-2"
                value={finalAmt}
                onChange={(e)=>setFinalAmt(e.target.value)}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">Final Slip</label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp"
                onChange={(e)=>setFile(e.target.files?.[0] || null)}
              />
            </div>
          </div>
          <button
            disabled={uploading}
            className="px-4 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {uploading ? "Uploading…" : "Submit Final Payment"}
          </button>
        </form>
      )}
    </div>
  );
}

function Card({ title, children }) {
  return <div className="border rounded p-4"><div className="font-semibold mb-2">{title}</div>{children}</div>;
}
function Item({ label, value }) {
  return <div className="flex text-sm justify-between py-1"><div className="text-gray-600">{label}</div><div className="font-medium">{value}</div></div>;
}
