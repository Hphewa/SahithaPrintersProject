// frontend/src/pages/customer/quotations/QuotationCreate.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import {
  fetchProductsForCustomer,
  fetchProduct,
  fetchProductForCustomer,
  createQuotation,
  getCurrentCustomerIdStrict,
} from "../../../services/api";

function useQuery() {
  const { search } = useLocation();
  return useMemo(() => new URLSearchParams(search), [search]);
}

function todayISOPlus(days = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

export default function QuotationCreate() {
  const nav = useNavigate();
  const q = useQuery();

  // identity
  const [customerId, setCustomerId] = useState(null);
  const [idLoading, setIdLoading] = useState(true);
  useEffect(() => {
    (async () => {
      try {
        const id = await getCurrentCustomerIdStrict();
        setCustomerId(id);
      } catch {
        setCustomerId(null);
      } finally {
        setIdLoading(false);
      }
    })();
  }, []);

  // product & options
  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState(q.get("productId") || "");
  const [papers, setPapers] = useState([]);
  const [sizes, setSizes] = useState([]);
  const [selectedPublic, setSelectedPublic] = useState(null);

  // form state
  const [form, setForm] = useState({
    quantity: "",          // required
    paperTypeId: "",       // optional
    sizeId: "",            // optional
    colorMode: "",         // optional (no default)
    sides: "",             // optional (no default)
    needDate: "",          // required (future)
    comments: "",          // optional
  });
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  // load product list
  useEffect(() => {
    (async () => {
      try {
        const items = await fetchProductsForCustomer();
        setProducts(items || []);
      } catch (e) {
        console.error(e);
      }
    })();
  }, []);

  // when product changes, load paper/size
  useEffect(() => {
    if (!productId) {
      setPapers([]);
      setSizes([]);
      setSelectedPublic(null);
      setForm((f) => ({ ...f, paperTypeId: "", sizeId: "" }));
      return;
    }
    (async () => {
      try {
        const { papers, sizes } = await fetchProduct(productId);
        setPapers(papers || []);
        setSizes(sizes || []);
        setForm((f) => ({ ...f, paperTypeId: "", sizeId: "" }));
        const pub = await fetchProductForCustomer(productId);
        setSelectedPublic(pub);
      } catch (e) {
        console.error(e);
        alert("Failed to load product options");
      }
    })();
  }, [productId]);

  function validate() {
    const next = {};
    // product
    if (!productId) next.productId = "Please select a product.";
    // quantity
    const qNum = Number(form.quantity);
    if (!form.quantity || Number.isNaN(qNum) || qNum <= 0) {
      next.quantity = "Quantity is required and must be greater than 0.";
    }
    // need date: must be strictly after today
    if (!form.needDate) {
      next.needDate = "Please choose a need date.";
    } else {
      const picked = new Date(form.needDate);
      const min = new Date(todayISOPlus(1)); // tomorrow
      if (picked < min) next.needDate = "Need date must be after today.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!customerId) return alert("Cannot determine your customer account.");
    if (!validate()) return;

    const payload = {
      customerId,
      productId,
      quantity: Number(form.quantity),
      // only include optionals when chosen
      paperTypeId: form.paperTypeId || undefined,
      sizeId: form.sizeId || undefined,
      colorMode: form.colorMode || undefined,
      sides: form.sides || undefined,
      needDate: form.needDate, // required and validated
      comments: form.comments || undefined,
    };

    try {
      setSubmitting(true);
      const created = await createQuotation(payload, file);
      nav(`/customer/quotations/${created._id}`);
    } catch (err) {
      console.error(err);
      alert(err?.response?.data?.message || "Failed to create quotation");
    } finally {
      setSubmitting(false);
    }
  };

  const minDate = todayISOPlus(1); // UI guard: tomorrow and beyond

  return (
    <div className="min-h-[70vh] flex items-start sm:items-center justify-center p-4">
      <div className="w-full max-w-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-semibold">New Quotation</h1>
          <Link to="/customer/quotations" className="text-gray-800 hover:underline">← Back</Link>
        </div>

        <div className="rounded-2xl border bg-white shadow-sm p-5">
          {idLoading ? (
            <div>Loading your account…</div>
          ) : !customerId ? (
            <div className="text-red-600">
              We couldn’t find your customer account. Please sign in as a customer.
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-5">
              {/* product preview */}
              {productId && selectedPublic && (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                  <div className="flex items-start gap-4">
                    <div className="h-20 w-28 bg-white overflow-hidden rounded-lg border">
                      {selectedPublic.images?.[0]?.url ? (
                        <img
                          src={selectedPublic.images[0].url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900">
                        {selectedPublic.productName}
                      </div>
                      <div className="text-sm text-gray-600 line-clamp-3">
                        {selectedPublic.description || "—"}
                      </div>
                      <Link
                        to={`/products/${selectedPublic._id}`}
                        className="inline-block mt-1 text-sm text-gray-700 underline hover:no-underline"
                      >
                        View details
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {/* Product (required) */}
              <div>
                <label className="block text-sm font-medium mb-1">
                  Product <span className="text-red-600">*</span>
                </label>
                <select
                  className={`w-full border rounded p-2 ${errors.productId ? "border-red-400" : ""}`}
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                >
                  <option value="">-- select --</option>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.productName}
                    </option>
                  ))}
                </select>
                {errors.productId && <p className="text-xs text-red-600 mt-1">{errors.productId}</p>}
              </div>

              {/* Qty + Need date (both required) */}
              <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Quantity <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    className={`w-full border rounded p-2 ${errors.quantity ? "border-red-400" : ""}`}
                    value={form.quantity}
                    onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
                    placeholder="enter quantity"
                  />
                  {errors.quantity && <p className="text-xs text-red-600 mt-1">{errors.quantity}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Need date <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="date"
                    className={`w-full border rounded p-2 ${errors.needDate ? "border-red-400" : ""}`}
                    value={form.needDate}
                    min={minDate}
                    onChange={(e) => setForm((f) => ({ ...f, needDate: e.target.value }))}
                  />
                  <p className="text-xs text-gray-500 mt-1">Choose a date after today.</p>
                  {errors.needDate && <p className="text-xs text-red-600">{errors.needDate}</p>}
                </div>
              </div>

              {/* Paper + Size (optional) */}
              <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Paper <span className="text-gray-400 text-xs">(optional)</span>
                  </label>
                  <select
                    className="w-full border rounded p-2"
                    value={form.paperTypeId}
                    onChange={(e) => setForm((f) => ({ ...f, paperTypeId: e.target.value }))}
                    disabled={!papers.length}
                  >
                    <option value="">{papers.length ? "(none)" : "— no paper options —"}</option>
                    {papers.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.paperType} {p.paperPrice ? `(Rs. ${p.paperPrice})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Size <span className="text-gray-400 text-xs">(optional)</span>
                  </label>
                  <select
                    className="w-full border rounded p-2"
                    value={form.sizeId}
                    onChange={(e) => setForm((f) => ({ ...f, sizeId: e.target.value }))}
                    disabled={!sizes.length}
                  >
                    <option value="">{sizes.length ? "(none)" : "— no size options —"}</option>
                    {sizes.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.size}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Color + Sides (optional, no default) */}
              <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Color mode <span className="text-gray-400 text-xs">(optional)</span>
                  </label>
                  <select
                    className="w-full border rounded p-2"
                    value={form.colorMode}
                    onChange={(e) => setForm((f) => ({ ...f, colorMode: e.target.value }))}
                  >
                    <option value="">(none)</option>
                    <option>OneColor</option>
                    <option>TwoColor</option>
                    <option>FourColor</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Sides <span className="text-gray-400 text-xs">(optional)</span>
                  </label>
                  <select
                    className="w-full border rounded p-2"
                    value={form.sides}
                    onChange={(e) => setForm((f) => ({ ...f, sides: e.target.value }))}
                  >
                    <option value="">(none)</option>
                    <option>single</option>
                    <option>double</option>
                  </select>
                </div>
              </div>

              {/* Comments (optional) */}
              <div>
                <label className="block text-sm font-medium mb-1">
                  Comments <span className="text-gray-400 text-xs">(optional)</span>
                </label>
                <textarea
                  rows={4}
                  className="w-full border rounded p-2"
                  value={form.comments}
                  onChange={(e) => setForm((f) => ({ ...f, comments: e.target.value }))}
                  placeholder="Any notes for the manager (optional)"
                />
              </div>

              {/* File (optional) */}
              <div>
                <label className="block text-sm font-medium mb-1">
                  Design file <span className="text-gray-400 text-xs">(optional)</span>
                </label>
                <input
                  type="file"
                  accept=".pdf,.ai,.eps,.psd,.png,.jpg,.jpeg,.tif,.tiff,.svg,.zip"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded bg-gray-900 text-white hover:bg-gray-800 disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Create Quotation"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
