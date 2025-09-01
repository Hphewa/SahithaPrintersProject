import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  API_BASE,
  fetchQuotation,
  getCurrentCustomerIdStrict,   // ⬅️ use strict resolver
  updateCustomerQuotation,
} from "../../../services/api";

export default function QuotationEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const [quotation, setQuotation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [customerId, setCustomerId] = useState(null);
  const [form, setForm] = useState({
    quantity: 0,
    colorMode: "OneColor",
    sides: "single",
    needDate: "",
    comments: "",
  });
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // resolve logged-in customer id (or null)
  useEffect(() => {
    (async () => {
      try {
        const cid = await getCurrentCustomerIdStrict();
        setCustomerId(cid);
      } catch {
        setCustomerId(null);
      }
    })();
  }, []);

  // load quotation + ensure it belongs to this customer
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const data = await fetchQuotation(id);

        // ownership check
        const cid = await getCurrentCustomerIdStrict().catch(() => null);
        const ownerId =
          data?.customerId?._id || data?.customer?._id || data?.customerId || null;

        if (cid && ownerId && String(ownerId) !== String(cid)) {
          setQuotation(null); // pretend not found
          return;
        }

        setQuotation(data);
        setForm({
          quantity: data.quantity || 0,
          colorMode: data.colorMode || "OneColor",
          sides: data.sides || "single",
          needDate: data.needDate
            ? new Date(data.needDate).toISOString().split("T")[0]
            : "",
          comments: data.comments || "",
        });
      } catch {
        setQuotation(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!customerId) return alert("Cannot determine your customer account.");
    if (form.quantity <= 0) return alert("Quantity must be greater than 0.");

    const payload = {
      customerId,
      productId: quotation?.productId?._id, // not changed but fine to send
      quantity: form.quantity,
      colorMode: form.colorMode,
      sides: form.sides,
      needDate: form.needDate || undefined,
      comments: form.comments || undefined,
    };

    try {
      setSubmitting(true);
      const updated = await updateCustomerQuotation(id, payload, file);
      nav(`/customer/quotations/${updated?._id || id}`);
    } catch (err) {
      console.error(err);
      alert(err?.response?.data?.message || "Failed to update quotation");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div>Loading…</div>;
  if (!quotation) return <div>Not found</div>;

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Edit Quotation {quotation.quotationNo}</h1>
        <Link to="/customer/quotations" className="text-indigo-600 hover:underline">
          ← Back to list
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Product</label>
          <div className="w-full border rounded p-2 bg-gray-100">
            {quotation.productId?.productName || "—"}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Quantity</label>
          <input
            type="number"
            min={1}
            className="w-full border rounded p-2"
            value={form.quantity}
            onChange={(e) =>
              setForm((f) => ({ ...f, quantity: Number(e.target.value) }))
            }
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Color Mode</label>
          <select
            className="w-full border rounded p-2"
            value={form.colorMode}
            onChange={(e) => setForm((f) => ({ ...f, colorMode: e.target.value }))}
          >
            <option>OneColor</option>
            <option>TwoColor</option>
            <option>FourColor</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Sides</label>
          <select
            className="w-full border rounded p-2"
            value={form.sides}
            onChange={(e) => setForm((f) => ({ ...f, sides: e.target.value }))}
          >
            <option>single</option>
            <option>double</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Need Date</label>
          <input
            type="date"
            className="w-full border rounded p-2"
            value={form.needDate}
            onChange={(e) => setForm((f) => ({ ...f, needDate: e.target.value }))}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Comments</label>
          <textarea
            rows={4}
            className="w-full border rounded p-2"
            value={form.comments}
            onChange={(e) => setForm((f) => ({ ...f, comments: e.target.value }))}
          />
        </div>

        {/* Design file: show current + allow replace */}
        <div>
          <label className="block text-sm font-medium mb-1">Design File (optional)</label>
          {quotation.designFileUrl && (
            <div className="mb-2 text-sm">
              Current:&nbsp;
              <a
                className="text-indigo-600 underline"
                href={`${API_BASE}${quotation.designFileUrl}`}
                target="_blank"
                rel="noreferrer"
              >
                View / download
              </a>
            </div>
          )}
          <input
            type="file"
            accept=".pdf,.ai,.eps,.psd,.png,.jpg,.jpeg,.tif,.tiff,.svg,.zip"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          {file && (
            <div className="mt-2 text-sm text-gray-700">
              Selected file: {file.name}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting ? "Submitting..." : "Save Changes"}
        </button>
      </form>
    </div>
  );
}
