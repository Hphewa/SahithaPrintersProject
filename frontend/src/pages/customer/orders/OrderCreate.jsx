// frontend/src/pages/customer/orders/OrderCreate.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  fetchQuotation,
  getBankAccounts,
  createOrder,
  getCurrentCustomerIdStrict, // ✅ strict customer guard
} from "../../../services/api";

export default function OrderCreate() {
  const nav = useNavigate();
  const { search } = useLocation();
  const quotationId = new URLSearchParams(search).get("quotationId");

  const [q, setQ] = useState(null);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [deliveryMode, setDeliveryMode] = useState("pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [advanceAmount, setAdvanceAmount] = useState(0);
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // helpful flags for UX
  const [noCustomer, setNoCustomer] = useState(false);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);

        // 1) must be logged in as a customer
        let cid;
        try {
          cid = await getCurrentCustomerIdStrict();
        } catch {
          cid = null;
        }
        if (!alive) return;
        if (!cid) {
          setNoCustomer(true);
          return;
        }

        // 2) fetch quotation and ensure it belongs to this customer
        const data = await fetchQuotation(quotationId);
        if (!alive) return;

        if (!data) {
          setQ(null);
          return;
        }

        const qCustomerId =
          data?.customerId?._id ?? data?.customerId ?? data?.customer?._id ?? null;

        if (qCustomerId && String(qCustomerId) !== String(cid)) {
          setForbidden(true);
          return;
        }

        setQ(data);

        // 3) load banks and default advance
        const b = await getBankAccounts();
        if (!alive) return;
        setBanks(b || []);
        setAdvanceAmount(Math.round((data?.finalPrice || 0) * 0.3)); // default 30%
      } catch (e) {
        alert("Failed to load quotation/banks");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [quotationId]);

  const total = q?.finalPrice || 0;
  const finalDue = useMemo(
    () => Math.max(total - Number(advanceAmount || 0), 0),
    [total, advanceAmount]
  );

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!q?._id) return;
    if (deliveryMode === "delivery" && !deliveryAddress.trim())
      return alert("Please enter delivery address");
    if (!file) return alert("Please upload the advance payment slip");

    try {
      setSubmitting(true);
      const created = await createOrder({
        quotationId: q._id,
        deliveryMode,
        deliveryAddress,
        advanceAmount: Number(advanceAmount || 0),
        advanceReceipt: file,
      });
      nav(`/customer/orders/${created._id}`);
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to place order");
    } finally {
      setSubmitting(false);
    }
  };

  // Guarded UX states
  if (!loading && noCustomer) {
    return (
      <div className="p-6">
        <div className="text-red-600">Please sign in as a customer to place an order.</div>
        <div className="mt-2">
          <Link to="/login" className="text-indigo-600 hover:underline">Go to login</Link>
        </div>
      </div>
    );
  }

  if (!loading && forbidden) {
    return (
      <div className="p-6">
        You do not have access to this quotation.
        <div className="mt-2">
          <Link to="/customer/quotations" className="text-indigo-600 hover:underline">← Back</Link>
        </div>
      </div>
    );
  }

  if (loading) return <div className="p-6">Loading…</div>;
  if (!q) return <div className="p-6">Quotation not found</div>;

  if (q.status !== "accepted" || q.finalPrice == null) {
    return (
      <div className="p-6">
        This quotation is not eligible for ordering yet.
        <div className="mt-2">
          <Link to="/customer/quotations" className="text-indigo-600 hover:underline">← Back</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Place Order</h1>
        <Link to={`/customer/quotations/${q._id}`} className="text-indigo-600 hover:underline">
          ← Back to quotation
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Quotation Summary">
          <Item label="Quotation #" value={q.quotationNo} />
          <Item label="Product" value={q.productId?.productName} />
          <Item label="Qty" value={q.quantity} />
          <Item label="Color/Sides" value={`${q.colorMode} / ${q.sides}`} />
          <Item label="Total Price" value={`Rs. ${total}`} />
        </Card>

        <Card title="Bank Details">
          <div className="text-sm">
            {banks.map((b, i) => (
              <div key={i} className="mb-2">
                <div className="font-medium">{b.bank}</div>
                <div>{b.accountName}</div>
                <div>Account: {b.accountNumber}</div>
                <div>Branch: {b.branch}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <form onSubmit={onSubmit} className="border rounded p-4 space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium mb-1">Delivery Mode</label>
            <select
              className="w-full border rounded p-2"
              value={deliveryMode}
              onChange={(e) => setDeliveryMode(e.target.value)}
            >
              <option value="pickup">Pickup at shop</option>
              <option value="delivery">Delivery to address</option>
            </select>
          </div>

          {deliveryMode === "delivery" && (
            <div>
              <label className="block text-sm font-medium mb-1">Delivery Address</label>
              <input
                className="w-full border rounded p-2"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="No. 25, High Level Rd, Maharagama"
              />
            </div>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="block text-sm font-medium mb-1">Advance Amount</label>
            <input
              type="number"
              min={0}
              className="w-full border rounded p-2"
              value={advanceAmount}
              onChange={(e) => setAdvanceAmount(e.target.value)}
            />
          </div>
          <div className="flex items-end">
            <div className="text-sm text-gray-700">
              Final due after advance: <span className="font-semibold">Rs. {finalDue}</span>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Upload Advance Slip (required)</label>
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </div>

        <button
          disabled={submitting}
          className="px-4 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {submitting ? "Placing…" : "Place Order"}
        </button>
      </form>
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
