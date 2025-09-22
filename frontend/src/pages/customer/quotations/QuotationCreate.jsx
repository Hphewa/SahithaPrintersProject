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

const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";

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
    quantity: "",
    paperTypeId: "",
    sizeId: "",
    colorMode: "",
    sides: "",
    needDate: "",
    comments: "",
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
    if (!productId) next.productId = "Please select a product.";
    const qNum = Number(form.quantity);
    if (!form.quantity || Number.isNaN(qNum) || qNum <= 0) {
      next.quantity = "Quantity is required and must be greater than 0.";
    }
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
      paperTypeId: form.paperTypeId || undefined,
      sizeId: form.sizeId || undefined,
      colorMode: form.colorMode || undefined,
      sides: form.sides || undefined,
      needDate: form.needDate,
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

  const minDate = todayISOPlus(1);

  return (
    <div className="min-h-[70vh] p-6" style={{ backgroundColor: CLOUD }}>
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold" style={{ color: NAVY }}>
              New Quotation
            </h1>
            <p className="text-sm text-gray-600">
              Fill out a few details and we’ll prepare your quotation.
            </p>
          </div>
          <Link
            to="/customer/quotations"
            className="text-sm hover:opacity-80"
            style={{ color: NAVY }}
          >
            ← Back
          </Link>
        </div>

        {/* PRODUCT CARD ABOVE THE FORM */}
        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm p-6 mb-6">
          <SectionTitle n={1} title="Choose product" />
          {/* Preview (bigger square image, shorter description) */}
          {productId && selectedPublic && (
            <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
              <div className="flex items-start gap-5">
                {/* BIG square image */}
                <div className="relative aspect-square w-56 md:w-72 bg-white overflow-hidden rounded-xl border shadow-sm flex items-center justify-center">
                  {selectedPublic.images?.[0]?.url ? (
                    <img
                      src={selectedPublic.images[0].url}
                      alt={selectedPublic.productName || ""}
                      className="max-h-full max-w-full object-contain p-2"
                    />
                  ) : null}
                </div>

                {/* Text (trimmed description) */}
                <div className="min-w-0">
                  <div className="font-semibold text-gray-900 truncate">
                    {selectedPublic.productName}
                  </div>
                  {/* reduce to 2 lines to give image more room */}
                  <div className="text-sm text-gray-600 line-clamp-2">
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

          {/* Selector (outside the form but same state) */}
          <div className="mt-4">
            <Label required>Product</Label>
            <select
              className={`w-full border rounded-md p-2.5 text-sm ${
                errors.productId ? "border-red-400" : "border-gray-300"
              }`}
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
            {errors.productId && <ErrorMsg>{errors.productId}</ErrorMsg>}
          </div>
        </div>

        {/* Main form card: Steps 2–4 */}
        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm p-6">
          {idLoading ? (
            <div>Loading your account…</div>
          ) : !customerId ? (
            <div className="text-red-600">
              We couldn’t find your customer account. Please sign in as a customer.
            </div>
          ) : (
            <form onSubmit={onSubmit} className="grid gap-8 md:grid-cols-2">
              {/* LEFT: Steps 2 & 3 */}
              <div className="space-y-6">
                {/* Step 2: Job details */}
                <SectionTitle n={2} title="Job details" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label required>Quantity</Label>
                    <input
                      type="number"
                      min={1}
                      className={`w-full border rounded-md p-2.5 text-sm ${
                        errors.quantity ? "border-red-400" : "border-gray-300"
                      }`}
                      value={form.quantity}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, quantity: e.target.value }))
                      }
                      placeholder="enter quantity"
                    />
                    {errors.quantity && <ErrorMsg>{errors.quantity}</ErrorMsg>}
                  </div>

                  <div>
                    <Label required>Need date</Label>
                    <input
                      type="date"
                      className={`w-full border rounded-md p-2.5 text-sm ${
                        errors.needDate ? "border-red-400" : "border-gray-300"
                      }`}
                      value={form.needDate}
                      min={minDate}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, needDate: e.target.value }))
                      }
                    />
                    <p className="text-xs text-gray-500 mt-1">Must be after today.</p>
                    {errors.needDate && <ErrorMsg>{errors.needDate}</ErrorMsg>}
                  </div>
                </div>

                {/* Step 3: Options */}
                <SectionTitle n={3} title="Options (optional)" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>
                      Paper <span className="text-gray-400 text-xs">(optional)</span>
                    </Label>
                    <select
                      className="w-full border border-gray-300 rounded-md p-2.5 text-sm"
                      value={form.paperTypeId}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, paperTypeId: e.target.value }))
                      }
                      disabled={!papers.length}
                    >
                      <option value="">
                        {papers.length ? "(none)" : "— no paper options —"}
                      </option>
                      {papers.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.paperType} {p.paperPrice ? `(Rs. ${p.paperPrice})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <Label>
                      Size <span className="text-gray-400 text-xs">(optional)</span>
                    </Label>
                    <select
                      className="w-full border border-gray-300 rounded-md p-2.5 text-sm"
                      value={form.sizeId}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, sizeId: e.target.value }))
                      }
                      disabled={!sizes.length}
                    >
                      <option value="">
                        {sizes.length ? "(none)" : "— no size options —"}
                      </option>
                      {sizes.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.size}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <Label>
                      Color mode{" "}
                      <span className="text-gray-400 text-xs">(optional)</span>
                    </Label>
                    <select
                      className="w-full border border-gray-300 rounded-md p-2.5 text-sm"
                      value={form.colorMode}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, colorMode: e.target.value }))
                      }
                    >
                      <option value="">(none)</option>
                      <option>OneColor</option>
                      <option>TwoColor</option>
                      <option>FourColor</option>
                    </select>
                  </div>

                  <div>
                    <Label>
                      Sides <span className="text-gray-400 text-xs">(optional)</span>
                    </Label>
                    <select
                      className="w-full border border-gray-300 rounded-md p-2.5 text-sm"
                      value={form.sides}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, sides: e.target.value }))
                      }
                    >
                      <option value="">(none)</option>
                      <option>single</option>
                      <option>double</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* RIGHT: Step 4 + summary & submit */}
              <div className="space-y-6">
                <SectionTitle n={4} title="Notes & file (optional)" />
                <div>
                  <Label>
                    Comments <span className="text-gray-400 text-xs">(optional)</span>
                  </Label>
                  <textarea
                    rows={10}
                    className="w-full border border-gray-300 rounded-md p-2.5 text-sm"
                    value={form.comments}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, comments: e.target.value }))
                    }
                    placeholder="Any notes for the manager (optional)"
                  />
                </div>

                <div>
                  <Label>
                    Design file <span className="text-gray-400 text-xs">(optional)</span>
                  </Label>
                  <div className="rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <svg
                          className="h-6 w-6 text-gray-500"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeWidth="1.5"
                            d="M12 16v-8m0 0l-3 3m3-3l3 3M6 20h12a2 2 0 002-2V8.414a2 2 0 00-.586-1.414l-3.414-3.414A2 2 0 0014.586 3H6a2 2 0 00-2 2v13a2 2 0 002 2z"
                          />
                        </svg>
                        <div className="text-sm">
                          <div className="font-medium text-gray-800">
                            {file ? file.name : "Choose a file"}
                          </div>
                          <div className="text-gray-500">
                            PDF, AI, EPS, PSD, PNG, JPG, TIFF, SVG or ZIP
                          </div>
                        </div>
                      </div>

                      <label
                        className="shrink-0 cursor-pointer rounded-md px-3 py-2 text-sm text-white"
                        style={{ backgroundColor: NAVY }}
                      >
                        Browse…
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.ai,.eps,.psd,.png,.jpg,.jpeg,.tif,.tiff,.svg,.zip"
                          onChange={(e) => setFile(e.target.files?.[0] || null)}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Summary + submit */}
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700">
                  <div className="flex flex-wrap gap-x-6 gap-y-2">
                    <span>
                      <strong>Product:</strong>{" "}
                      {products.find((p) => p._id === productId)?.productName || "—"}
                    </span>
                    <span>
                      <strong>Qty:</strong> {form.quantity || "—"}
                    </span>
                    <span>
                      <strong>Need date:</strong> {form.needDate || "—"}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-md text-white disabled:opacity-50"
                    style={{ backgroundColor: NAVY }}
                  >
                    {submitting ? "Submitting..." : "Create Quotation"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Tips card BELOW as a wide rectangle */}
        <div className="mt-6 rounded-2xl border border-gray-200 bg-white shadow-sm p-5">
          <h3 className="font-semibold mb-2" style={{ color: NAVY }}>
            Helpful tips
          </h3>
          <ul className="grid gap-3 text-sm text-gray-700 md:grid-cols-2">
            <li className="flex gap-2">
              <Dot />
              Choose a product first to see available paper and size options.
            </li>
            <li className="flex gap-2">
              <Dot />
              Need date must be after today. Earlier dates may incur rush fees.
            </li>
            <li className="flex gap-2">
              <Dot />
              Uploading a design file helps us quote more accurately.
            </li>
            <li className="flex gap-2">
              <Dot />
              Add comments if you have finishing requests (lamination, die-cut, etc.).
            </li>
          </ul>

          <div className="mt-5 rounded-lg border border-gray-200 p-3 bg-gray-50">
            <div className="text-xs text-gray-600">
              Questions? Call us at{" "}
              <span className="font-medium text-gray-800">011 284 1251</span>{" "}
              or add details in the comments field. We’re happy to help.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---- small presentational atoms ---- */
function SectionTitle({ n, title }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold text-white"
        style={{ backgroundColor: NAVY }}
      >
        {n}
      </span>
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      <div className="flex-1 border-t border-gray-200 ml-2" />
    </div>
  );
}

function Label({ children, required = false }) {
  return (
    <label className="block text-sm font-medium mb-1 text-gray-800">
      {children} {required && <span className="text-red-600">*</span>}
    </label>
  );
}

function ErrorMsg({ children }) {
  return <p className="text-xs text-red-600 mt-1">{children}</p>;
}

function Dot() {
  return (
    <span className="mt-1 inline-block h-1.5 w-1.5 rounded-full bg-gray-400 shrink-0" />
  );
}
