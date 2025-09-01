import { useEffect, useMemo, useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import {
  fetchProductsForCustomer,
  fetchProduct,
  fetchProductForCustomer,
  createQuotation,
  getCurrentCustomerId,
} from "../../../services/api";

function useQuery() {
  const { search } = useLocation();
  return useMemo(() => new URLSearchParams(search), [search]);
}

export default function QuotationCreate() {
  const nav = useNavigate();
  const q = useQuery();

  // --- identity (async) ---
  const [customerId, setCustomerId] = useState(null);
  const [idLoading, setIdLoading] = useState(true);
  useEffect(() => {
    (async () => {
      try {
        const id = await getCurrentCustomerId();
        setCustomerId(id);
      } finally {
        setIdLoading(false);
      }
    })();
  }, []);

  // --- product & options ---
  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState(q.get("productId") || "");
  const [papers, setPapers] = useState([]);
  const [sizes, setSizes] = useState([]);
  const [selectedPublic, setSelectedPublic] = useState(null); // minimal product & images

  // --- form state ---
  const [form, setForm] = useState({
    quantity: 100,
    paperTypeId: "",
    sizeId: "",
    colorMode: "OneColor",
    sides: "single",
    needDate: "",
    comments: "",
  });
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Load product list (public catalog for names)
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

  // When product changes, load paper/size options (admin detail endpoint that returns papers/sizes)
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
        // 1) Options from admin/detail endpoint (your existing code path)
        const { papers, sizes } = await fetchProduct(productId);
        setPapers(papers || []);
        setSizes(sizes || []);
        setForm((f) => ({ ...f, paperTypeId: "", sizeId: "" }));

        // 2) Public product (for image/name display)
        const pub = await fetchProductForCustomer(productId);
        setSelectedPublic(pub);
      } catch (e) {
        console.error(e);
        alert("Failed to load product options");
      }
    })();
  }, [productId]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!customerId) return alert("Cannot determine your customer account.");
    if (!productId) return alert("Please select a product.");
    if (!form.quantity || form.quantity <= 0)
      return alert("Quantity must be greater than 0.");

    const payload = {
      customerId,
      productId,
      quantity: form.quantity,
      paperTypeId: form.paperTypeId || undefined,
      sizeId: form.sizeId || undefined,
      colorMode: form.colorMode,
      sides: form.sides,
      needDate: form.needDate || undefined,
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

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">New Quotation</h1>
        <Link to="/customer/quotations" className="text-gray-800 hover:underline">
          ← Back
        </Link>
      </div>

      {idLoading ? (
        <div>Loading your account…</div>
      ) : !customerId ? (
        <div className="text-red-600">
          We couldn’t find your customer account. Please sign in as a customer.
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {/* Selected product summary (if coming from Home/ProductPublic) */}
          {productId && selectedPublic && (
            <div className="rounded-2xl border border-gray-200 bg-white p-4">
              <div className="flex items-start gap-4">
                <div className="h-20 w-28 bg-gray-100 overflow-hidden rounded-lg">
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

          {/* Product */}
          <div>
            <label className="block text-sm font-medium mb-1">Product</label>
            <select
              className="w-full border rounded p-2"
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
          </div>

          {/* Qty + Need date */}
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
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
              <label className="block text-sm font-medium mb-1">Need date</label>
              <input
                type="date"
                className="w-full border rounded p-2"
                value={form.needDate}
                onChange={(e) => setForm((f) => ({ ...f, needDate: e.target.value }))}
              />
            </div>
          </div>

          {/* Paper + Size */}
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium mb-1">Paper</label>
              <select
                className="w-full border rounded p-2"
                value={form.paperTypeId}
                onChange={(e) => setForm((f) => ({ ...f, paperTypeId: e.target.value }))}
                disabled={!papers.length}
              >
                <option value="">(none)</option>
                {papers.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.paperType} {p.paperPrice ? `(Rs. ${p.paperPrice})` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Size</label>
              <select
                className="w-full border rounded p-2"
                value={form.sizeId}
                onChange={(e) => setForm((f) => ({ ...f, sizeId: e.target.value }))}
                disabled={!sizes.length}
              >
                <option value="">(none)</option>
                {sizes.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.size}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Color + Sides */}
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium mb-1">Color mode</label>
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
          </div>

          {/* Comments */}
          <div>
            <label className="block text-sm font-medium mb-1">Comments</label>
            <textarea
              rows={4}
              className="w-full border rounded p-2"
              value={form.comments}
              onChange={(e) => setForm((f) => ({ ...f, comments: e.target.value }))}
            />
          </div>

          {/* File */}
          <div>
            <label className="block text-sm font-medium mb-1">Design file (optional)</label>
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
  );
}
