// frontend/src/pages/customer/quotations/QuotationEdit.jsx
import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  API_BASE,
  fetchQuotation,
  getCurrentCustomerIdStrict,   // ⬅️ strict resolver
  updateCustomerQuotation,
  fetchProductForCustomer,      // ⬅️ NEW: used only to fetch image if missing
} from "../../../services/api";

/* ---- Brand palette (matches Create page) ---- */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const WHITE = "#FFFFFF";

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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: CLOUD }}>
        <div className="text-gray-600">Loading…</div>
      </div>
    );
  }
  if (!quotation) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <div className="text-gray-700">Not found</div>
        <div className="mt-2">
          <Link to="/customer/quotations" className="text-indigo-600 hover:underline">← Back to list</Link>
        </div>
      </div>
    );
  }

  const p = quotation.productId || {};

  return (
    <div className="min-h-screen" style={{ background: CLOUD }}>
      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold" style={{ color: NAVY }}>
            Edit Quotation {quotation.quotationNo}
          </h1>
          <Link to="/customer/quotations" className="hover:underline" style={{ color: NAVY }}>
            ← Back to list
          </Link>
        </div>

        {/* Top product summary */}
        <div className="grid gap-6 md:grid-cols-2 mb-8">
          {/* Product preview card (image + description + details link) */}
          <Card title="Product">
            <ProductPreview product={p} />
          </Card>

          <Card title="Quotation Info">
            <Item label="Quotation #" value={quotation.quotationNo} />
            <Item label="Created" value={formatDate(quotation.createdAt)} />
            <Item label="Status" value={titleCase(quotation.status)} />
          </Card>
        </div>

        {/* Main two-column form (mirrors Create page layout) */}
        <form onSubmit={handleSubmit} className="grid gap-6 md:grid-cols-2">
          {/* Left: Job details */}
          <div className="shadow rounded-2xl p-6" style={{ background: WHITE }}>
            <SectionTitle n={1} title="Job details" />
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                  Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  className="w-full border rounded-lg p-2.5 focus:outline-none focus:ring-2"
                  style={{ borderColor: CLOUD, background: WHITE }}
                  value={form.quantity}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, quantity: Number(e.target.value) }))
                  }
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                  Need date
                </label>
                <input
                  type="date"
                  className="w-full border rounded-lg p-2.5 focus:outline-none focus:ring-2"
                  style={{ borderColor: CLOUD, background: WHITE }}
                  value={form.needDate}
                  onChange={(e) => setForm((f) => ({ ...f, needDate: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                  Color mode
                </label>
                <select
                  className="w-full border rounded-lg p-2.5 focus:outline-none focus:ring-2"
                  style={{ borderColor: CLOUD, background: WHITE }}
                  value={form.colorMode}
                  onChange={(e) => setForm((f) => ({ ...f, colorMode: e.target.value }))}
                >
                  <option>OneColor</option>
                  <option>TwoColor</option>
                  <option>FourColor</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                  Sides
                </label>
                <select
                  className="w-full border rounded-lg p-2.5 focus:outline-none focus:ring-2"
                  style={{ borderColor: CLOUD, background: WHITE }}
                  value={form.sides}
                  onChange={(e) => setForm((f) => ({ ...f, sides: e.target.value }))}
                >
                  <option>single</option>
                  <option>double</option>
                </select>
              </div>
            </div>
          </div>

          {/* Right: Notes & file */}
          <div className="shadow rounded-2xl p-6 h-fit" style={{ background: WHITE }}>
            <SectionTitle n={2} title="Notes & file (optional)" />
            <div className="grid gap-4">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                  Comments
                </label>
                <textarea
                  rows={5}
                  className="w-full border rounded-lg p-2.5 focus:outline-none focus:ring-2"
                  style={{ borderColor: CLOUD, background: WHITE }}
                  value={form.comments}
                  onChange={(e) => setForm((f) => ({ ...f, comments: e.target.value }))}
                  placeholder="Any notes for the manager (optional)"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                  Design file
                </label>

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

                <div
                  className="border-2 border-dashed rounded-xl p-4"
                  style={{ borderColor: CLOUD, background: WHITE }}
                >
                  <input
                    type="file"
                    accept=".pdf,.ai,.eps,.psd,.png,.jpg,.jpeg,.tif,.tiff,.svg,.zip"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    Accepted: PDF, AI, EPS, PSD, PNG, JPG, JPEG, TIF/TIFF, SVG, ZIP
                  </p>
                  {file && (
                    <p className="text-xs text-gray-700 mt-2">Selected file: {file.name}</p>
                  )}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-lg text-white hover:opacity-90 disabled:opacity-50"
                  style={{ background: NAVY }}
                >
                  {submitting ? "Submitting..." : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </form>

        {/* Helpful tips (matches Create page tone) */}
        <div className="mt-8 shadow rounded-2xl p-6" style={{ background: WHITE }}>
          <SectionTitle n={3} title="Helpful tips" />
          <div className="grid md:grid-cols-2 gap-4 text-sm text-gray-700">
            <ul className="list-disc pl-5 space-y-1">
              <li>Update quantity, color mode, sides, or need date to refine your quote.</li>
              <li>Need date must be after today; earlier dates may incur rush fees.</li>
              <li>Use the comments box for finishing requests (lamination, die-cut, etc.).</li>
            </ul>
            <ul className="list-disc pl-5 space-y-1">
              <li>Re-upload the design file only if you want to replace the current one.</li>
              <li>If you don’t change the file, the current design remains attached.</li>
              <li>Questions? Call us at <span className="font-medium">011 284 1251</span>.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------ small UI helpers (no logic changes) ------------ */
function SectionTitle({ n, title }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div
        className="w-7 h-7 rounded-full flex items-center justify-center text-white text-sm"
        style={{ background: NAVY }}
      >
        {n}
      </div>
      <div className="font-semibold" style={{ color: NAVY }}>{title}</div>
    </div>
  );
}
function Card({ title, children }) {
  return (
    <div className="shadow rounded-2xl p-6" style={{ background: WHITE }}>
      <div className="font-semibold mb-3" style={{ color: NAVY }}>{title}</div>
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
function formatDate(d) {
  try {
    return new Date(d).toLocaleDateString();
  } catch {
    return "-";
  }
}
function titleCase(s = "") {
  return String(s).replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
}

/* ---------- Product preview (image + summary + CTA) ---------- */
function ProductPreview({ product = {} }) {
  const name = product.productName || product.name || "Product";
  const desc =
    product.shortDescription ||
    product.description ||
    "No description available for this product.";
  const [imgSrc, setImgSrc] = useState(() =>
    resolveProductImageFromObject(product)
  );

  // Lazily fetch first image if not on the product object
  useEffect(() => {
    let alive = true;
    (async () => {
      if (imgSrc) return;                          // already have something
      const id = product?._id;
      if (!id) return;
      try {
        const data = await fetchProductForCustomer(id);
        // API returns { _id, productName, description, images?: [{url,alt}] }
        const url =
          data?.images?.[0]?.url ||
          data?.imageUrl ||
          resolveProductImageFromObject(data) ||
          "";
        if (alive && url) setImgSrc(url);
      } catch {
        /* ignore – will fall back to placeholder */
      }
    })();
    return () => { alive = false; };
  }, [product?._id, imgSrc]);

  const detailsHref = `/products/${product?._id || ""}`; // adjust if your route differs
  const placeholder = "https://via.placeholder.com/96x120?text=Image";

  return (
    <div
      className="flex items-start gap-4 p-3 rounded-xl"
      style={{ background: "#F8FAFC", border: `1px solid ${CLOUD}` }}
    >
      <div className="shrink-0">
        <img
          src={imgSrc || placeholder}
          alt={name}
          className="w-20 h-24 object-cover rounded-lg"
          onError={(e) => { e.currentTarget.src = placeholder; }}
        />
      </div>

      <div className="min-w-0">
        <div className="font-semibold mb-1" style={{ color: NAVY }}>{name}</div>
        <p className="text-sm text-gray-700 mb-2 line-clamp-3">
          {truncate(desc, 200)}
        </p>
        {!!product?._id && (
          <Link to={detailsHref} className="text-indigo-600 underline text-sm">
            View details
          </Link>
        )}
      </div>
    </div>
  );
}

/* helpers for images */
function resolveProductImageFromObject(p = {}) {
  // Try common fields on the object; prefix API_BASE when it is a server path
  const src =
    p.imageUrl || p.thumbnailUrl || p.coverUrl || p.image || p.thumbnail || "";
  if (!src) return "";
  if (/^https?:\/\//i.test(src)) return src;
  return `${API_BASE}${src.startsWith("/") ? src : `/${src}`}`;
}
function truncate(s = "", n = 160) {
  if (s.length <= n) return s;
  return s.slice(0, n - 1) + "…";
}
