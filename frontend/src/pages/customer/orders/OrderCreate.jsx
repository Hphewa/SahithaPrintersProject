// frontend/src/pages/customer/orders/OrderCreate.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  fetchQuotation,
  getBankAccounts,
  createOrder,
  getCurrentCustomerIdStrict,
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

  const [noCustomer, setNoCustomer] = useState(false);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);

        let cid;
        try { cid = await getCurrentCustomerIdStrict(); } catch { cid = null; }
        if (!alive) return;
        if (!cid) { setNoCustomer(true); return; }

        const data = await fetchQuotation(quotationId);
        if (!alive) return;
        if (!data) { setQ(null); return; }

        const qCustomerId =
          data?.customerId?._id ?? data?.customerId ?? data?.customer?._id ?? null;
        if (qCustomerId && String(qCustomerId) !== String(cid)) {
          setForbidden(true);
          return;
        }

        setQ(data);

        const b = await getBankAccounts();
        if (!alive) return;
        setBanks(b || []);
        setAdvanceAmount(Math.round((data?.finalPrice || 0) * 0.3)); // 30%
      } catch {
        alert("Failed to load quotation/bank details");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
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

  if (!loading && noCustomer) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <div className="text-red-600 mb-2">Please sign in as a customer to place an order.</div>
        <Link to="/login" className="text-indigo-600 hover:underline">Go to login</Link>
      </div>
    );
  }
  if (!loading && forbidden) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        You do not have access to this quotation.
        <div className="mt-2">
          <Link to="/customer/quotations" className="text-indigo-600 hover:underline">← Back</Link>
        </div>
      </div>
    );
  }
  if (loading) return <div className="p-6 max-w-xl mx-auto">Loading…</div>;
  if (!q) return <div className="p-6 max-w-xl mx-auto">Quotation not found</div>;

  if (q.status !== "accepted" || q.finalPrice == null) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        This quotation is not eligible for ordering yet.
        <div className="mt-2">
          <Link to="/customer/quotations" className="text-indigo-600 hover:underline">← Back</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold">Place Order</h1>
          <Link to={`/customer/quotations/${q._id}`} className="text-indigo-600 hover:underline">
            ← Back to quotation
          </Link>
        </div>

        {/* Top summary cards */}
        <div className="grid gap-6 md:grid-cols-2 mb-8">
          <Card title="Quotation Summary">
            <Item label="Quotation #" value={q.quotationNo} />
            <Item label="Product" value={q.productId?.productName} />
            <Item label="Qty" value={q.quantity} />
            <Item label="Color/Sides" value={`${q.colorMode} / ${q.sides}`} />
            <Item label="Total Price" value={`Rs. ${total.toLocaleString()}`} />
          </Card>

          <Card title="Bank Details">
            <div className="text-sm">
              {banks.map((b, i) => (
                <div key={i} className="mb-3">
                  <div className="font-medium">{b.bank}</div>
                  <div>{b.accountName}</div>
                  <div>Account: {b.accountNumber}</div>
                  <div>Branch: {b.branch}</div>
                </div>
              ))}
              {banks.length === 0 && <div className="text-gray-500">No bank details available.</div>}
            </div>
          </Card>
        </div>

        {/* Centered form card */}
        <form onSubmit={onSubmit} className="max-w-2xl mx-auto bg-white shadow rounded-2xl p-6 space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-sm font-medium mb-1">Delivery Mode</label>
              <select
                className="w-full border rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                  className="w-full border rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="No. 25, High Level Rd, Maharagama"
                />
              </div>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-3 items-end">
            <div>
              <label className="block text-sm font-medium mb-1">
                Advance Amount <span className="text-gray-500">(30% fixed)</span>
              </label>
              <input
                type="number"
                min={0}
                className="w-full border rounded-lg p-2.5 bg-gray-100 cursor-not-allowed"
                value={advanceAmount}
                readOnly
              />
              <p className="text-xs text-gray-500 mt-1">
                This is auto-calculated as 30% of the total.
              </p>
            </div>
            <div className="md:col-span-2">
              <div className="text-sm text-gray-700">
                Final due after advance:&nbsp;
                <span className="font-semibold">Rs. {finalDue.toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Upload Advance Slip (required)</label>
            <div className="border-2 border-dashed rounded-xl p-4">
              <input
                type="file"
                required
                accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              <p className="text-xs text-gray-500 mt-2">
                Accepted: PDF, PNG, JPG, JPEG, TIF/TIFF, WEBP
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? "Placing…" : "Place Order"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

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
