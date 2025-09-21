// frontend/src/pages/inventory/ProductEdit.jsx
import { useEffect, useState, useMemo } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
  getProduct,
  updateProduct,
  deleteProduct,
  uploadProductImage,
  API_BASE,
  fetchPaperBoardOptions,
} from "../../services/api";

/* ===== Brand ===== */
const NAVY  = "#0B2A6B";
const CLOUD = "#F3F5F8";
const WHITE = "#FFFFFF";
const DANGER = "#DC2626";
const DANGER_HOVER = "#B91C1C";

/* ===== Utils (unchanged behavior) ===== */
function toAbs(url) {
  if (!url) return url;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE}${url.startsWith("/") ? url : `/${url}`}`;
}
function toRel(url) {
  if (!url) return url;
  const base = String(API_BASE).replace(/\/$/, "");
  return url.startsWith(base) ? url.slice(base.length) : url;
}

/* ===== Small UI primitives (outside component to avoid remount/focus bugs) ===== */
function Section({ accent = NAVY, title, right, children }) {
  return (
    <div className="rounded-2xl shadow-sm border border-gray-200 overflow-hidden bg-white">
      <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${accent}, ${NAVY})` }} />
      <div className="p-4 md:p-5">
        {(title || right) && (
          <div className="mb-3 flex items-center justify-between">
            {title ? <h2 className="font-semibold text-gray-800">{title}</h2> : <div />}
            {right}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
const Label = ({ children }) => <span className="block text-sm text-gray-700 mb-1">{children}</span>;
function Input(props) {
  return (
    <input
      {...props}
      className={`w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#0B2A6B] focus:border-[#0B2A6B] ${props.className || ""}`}
    />
  );
}
function InputSm(props) {
  return (
    <input
      {...props}
      className={`w-full rounded-lg border border-gray-300 px-3 py-2 outline-none text-sm focus:ring-2 focus:ring-[#0B2A6B] focus:border-[#0B2A6B] ${props.className || ""}`}
    />
  );
}
function Textarea(props) {
  return (
    <textarea
      {...props}
      className={`w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#0B2A6B] focus:border-[#0B2A6B] ${props.className || ""}`}
    />
  );
}
function BtnPrimary({ children, className = "", ...props }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 px-5 h-10 rounded-lg text-white shadow-sm transition disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-offset-2 ${className}`}
      style={{ background: NAVY }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "#0a235d")}
      onMouseLeave={(e) => (e.currentTarget.style.background = NAVY)}
    >
      {children}
    </button>
  );
}
function BtnGhost({ children, className = "", ...props }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 px-5 h-10 rounded-lg border transition focus:outline-none focus:ring-2 focus:ring-offset-2 ${className}`}
      style={{ color: NAVY, borderColor: NAVY, background: WHITE }}
      onMouseEnter={(e) => (e.currentTarget.style.background = CLOUD)}
      onMouseLeave={(e) => (e.currentTarget.style.background = WHITE)}
    >
      {children}
    </button>
  );
}
function BtnDanger({ children, className = "", ...props }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 px-5 h-10 rounded-lg text-white shadow-sm transition disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-offset-2 ${className}`}
      style={{ background: DANGER }}
      onMouseEnter={(e) => (e.currentTarget.style.background = DANGER_HOVER)}
      onMouseLeave={(e) => (e.currentTarget.style.background = DANGER)}
    >
      {children}
    </button>
  );
}
function BtnSmallDanger(props) {
  return <BtnDanger {...props} className={`h-9 px-3 text-sm ${props.className || ""}`} />;
}
function BtnSmallGhost(props) {
  return <BtnGhost {...props} className={`h-9 px-3 text-sm ${props.className || ""}`} />;
}

/* ===== Confirm Modal ===== */
function ConfirmModal({ open, title, message, confirmText = "Confirm", cancelText = "Cancel", onConfirm, onCancel }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={onCancel} />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl bg-white shadow-lg border border-gray-200 overflow-hidden">
          <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${NAVY}, #4F46E5)` }} />
          <div className="p-5">
            <h3 className="text-lg font-semibold mb-1" style={{ color: NAVY }}>{title}</h3>
            <p className="text-sm text-gray-700">{message}</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <BtnGhost onClick={onCancel}>{cancelText}</BtnGhost>
              <BtnDanger onClick={onConfirm}>{confirmText}</BtnDanger>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ===== Page ===== */
export default function ProductEdit() {
  const { id } = useParams();
  const nav = useNavigate();

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [product, setProduct] = useState(null);

  const [papers, setPapers] = useState([]);
  const [sizes, setSizes] = useState([]);
  const [images, setImages] = useState([]);

  // catalog for suggestions
  const [catalog, setCatalog] = useState([]);
  const labelByName = useMemo(() => {
    const m = new Map();
    for (const it of catalog) m.set(it.name, it.label);
    return m;
  }, [catalog]);

  const [form, setForm] = useState({
    productName: "",
    artworkCost: 0,
    machineCost: 0,
    plateCost: 0,
    additionalCost: 0,
    qty: 1,
    startByQuantity: 0,
    description: "",
  });

  const [confirm, setConfirm] = useState({ open: false });

  const load = async () => {
    try {
      setLoading(true);
      const [res, cat] = await Promise.all([
        getProduct(id),
        fetchPaperBoardOptions().catch(() => []),
      ]);
      setCatalog(cat || []);
      setProduct(res.product);
      setForm({
        productName: res.product.productName || "",
        artworkCost: res.product.artworkCost ?? 0,
        machineCost: res.product.machineCost ?? 0,
        plateCost: res.product.plateCost ?? 0,
        additionalCost: res.product.additionalCost ?? 0,
        qty: res.product.qty ?? 1,
        startByQuantity: res.product.startByQuantity ?? 0,
        description: res.product.description || "",
      });
      setPapers(res.papers || []);
      setSizes(res.sizes?.map((s) => s.size) || []);
      setImages((res.images || []).map((im) => ({ ...im, url: toAbs(im.url) })));
      setErr("");
    } catch (e) {
      setErr(e?.response?.data?.message || e.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  /* ----- derived values for summary ----- */
  const subtotal = (Number(form.artworkCost) || 0)
    + (Number(form.machineCost) || 0)
    + (Number(form.plateCost) || 0)
    + (Number(form.additionalCost) || 0);
  const perUnit = Number(form.qty) > 0 ? subtotal / Number(form.qty) : 0;

  /* ----- handlers ----- */
  const onChange = (e) => {
    const { name, value } = e.target;
    const numeric = ["artworkCost","machineCost","plateCost","additionalCost","qty","startByQuantity"].includes(name);
    setForm((p) => ({ ...p, [name]: numeric ? Number(value) : value }));
  };

  const save = async () => {
    try {
      await updateProduct(id, {
        ...form,
        paperOptions: papers.map((p) => ({
          paperType: p.paperType,
          paperPrice: Number(p.paperPrice),
        })),
        sizes,
        images: images.map((im) => ({ url: toRel(im.url), alt: im.alt || "" })),
      });
      alert("Saved");
      load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message || "Failed to save");
    }
  };

  const openDelete = () => setConfirm({ open: true });
  const closeDelete = () => setConfirm({ open: false });

  const doDelete = async () => {
    try {
      await deleteProduct(id);
      closeDelete();
      nav("/inventory/products");
    } catch (e) {
      alert(e?.response?.data?.message || e.message || "Failed to delete");
    }
  };

  const addPaper = () => setPapers((p) => [...p, { paperType: "", paperPrice: 0 }]);
  const rmPaper = (i) => setPapers((p) => p.filter((_, idx) => idx !== i));
  const updPaper = (i, k, v) =>
    setPapers((p) =>
      p.map((row, idx) => (idx === i ? { ...row, [k]: k === "paperPrice" ? Number(v) : v } : row))
    );

  const addSize = () => setSizes((s) => [...s, ""]);
  const rmSize = (i) => setSizes((s) => s.filter((_, idx) => idx !== i));
  const updSize = (i, v) => setSizes((s) => s.map((row, idx) => (idx === i ? v : row)));

  const doUpload = async (file, alt) => {
    try {
      await uploadProductImage(id, file, alt);
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message || "Image upload failed");
    }
  };

  const rmImage = (i) => setImages((arr) => arr.filter((_, idx) => idx !== i));
  const updImageAlt = (i, v) => setImages((arr) => arr.map((im, idx) => (idx === i ? { ...im, alt: v } : im)));

  /* ----- UI ----- */
  if (loading) return <div className="p-6">Loading…</div>;
  if (err) return <div className="p-6 text-red-600">{err}</div>;
  if (!product) return null;

  return (
    <div className="min-h-screen" style={{ background: CLOUD }}>
      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-sm" style={{ background: "#ECF3FF", color: NAVY }}>
              Edit Product
            </span>
            <div className="space-y-0.5">
              <h1 className="text-2xl font-bold" style={{ color: NAVY }}>{product.productName || "—"}</h1>
              <p className="text-sm text-gray-600">ID: {product._id}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link to="/inventory/products">
              <BtnGhost>Back</BtnGhost>
            </Link>
            <BtnDanger onClick={openDelete}>Delete</BtnDanger>
            <BtnPrimary onClick={save}>Save</BtnPrimary>
          </div>
        </div>

        {/* Content grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: form (2 cols) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Base fields */}
            <Section title="Basics">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <Label>Product Name</Label>
                  <Input name="productName" value={form.productName} onChange={onChange} placeholder="e.g., Business Card" />
                </div>

                <div>
                  <Label>Quantity</Label>
                  <div className="flex">
                    <Input type="number" name="qty" value={form.qty} onChange={onChange} min={1} className="rounded-r-none" />
                    <div className="px-3 flex items-center rounded-r-lg border border-l-0 text-sm" style={{ borderColor: "#D1D5DB", background: CLOUD, color: "#111827" }}>
                      units
                    </div>
                  </div>
                </div>

                <div>
                  <Label>Start By Quantity</Label>
                  <Input type="number" name="startByQuantity" value={form.startByQuantity} onChange={onChange} min={0} placeholder="Optional" />
                </div>

                <div className="md:col-span-2">
                  <Label>Description</Label>
                  <Textarea name="description" value={form.description} onChange={onChange} rows={3} placeholder="Notes visible to internal team" />
                </div>
              </div>
            </Section>

            {/* Costs */}
            <Section title="Costs (LKR)" accent="#22C55E">
              <div className="grid md:grid-cols-2 gap-4">
                {[
                  { key: "artworkCost", label: "Artwork Cost" },
                  { key: "machineCost", label: "Machine Cost" },
                  { key: "plateCost", label: "Plate Cost" },
                  { key: "additionalCost", label: "Additional Cost" },
                ].map(({ key, label }) => (
                  <div key={key}>
                    <Label>{label}</Label>
                    <div className="flex">
                      <div className="px-3 flex items-center rounded-l-lg border text-sm" style={{ borderColor: "#D1D5DB", background: CLOUD, color: "#111827" }}>
                        LKR
                      </div>
                      <Input type="number" min="0" name={key} value={form[key]} onChange={onChange} className="rounded-l-none" />
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-2">Use “Additional Cost” for extras like lamination or special packing.</p>
            </Section>

            {/* Paper Options */}
            <Section
              title="Paper / Board Options"
              right={<BtnGhost onClick={addPaper}>+ Add</BtnGhost>}
            >
              <datalist id="paperBoardList">
                {catalog.map((opt) => (
                  <option key={opt.id} value={opt.name}>{opt.label}</option>
                ))}
              </datalist>

              <div className="grid gap-3">
                {papers.map((p, i) => (
                  <div key={i} className="grid md:grid-cols-3 gap-3">
                    <div>
                      <Input
                        placeholder="Type (pick from suggestions)"
                        list="paperBoardList"
                        value={p.paperType}
                        onChange={(e) => updPaper(i, "paperType", e.target.value)}
                      />
                      {p.paperType && labelByName.get(p.paperType) && (
                        <div className="text-xs mt-1 text-gray-500">{labelByName.get(p.paperType)}</div>
                      )}
                    </div>

                    <div className="flex">
                      <div className="px-3 flex items-center rounded-l-lg border text-sm" style={{ borderColor: "#D1D5DB", background: CLOUD, color: "#111827" }}>
                        LKR
                      </div>
                      <Input
                        type="number"
                        min="0"
                        placeholder="Price"
                        value={p.paperPrice}
                        onChange={(e) => updPaper(i, "paperPrice", e.target.value)}
                        className="rounded-l-none"
                      />
                    </div>

                    <BtnSmallDanger onClick={() => rmPaper(i)}>Remove</BtnSmallDanger>
                  </div>
                ))}
                {!papers.length && <div className="text-sm text-gray-500">No paper options</div>}
              </div>
            </Section>

            {/* Sizes */}
            <Section
              title="Sizes"
              right={<BtnGhost onClick={addSize}>+ Add</BtnGhost>}
            >
              <div className="grid gap-3">
                {sizes.map((s, i) => (
                  <div key={i} className="grid md:grid-cols-[1fr_auto] gap-3">
                    <Input placeholder='e.g., 3.5" × 2" | A5 | 10 × 15 cm' value={s} onChange={(e) => updSize(i, e.target.value)} />
                    <BtnSmallDanger onClick={() => rmSize(i)}>Remove</BtnSmallDanger>
                  </div>
                ))}
                {!sizes.length && <div className="text-sm text-gray-500">No sizes</div>}
              </div>
            </Section>

            {/* Images */}
            <Section title="Images">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-4">
                {images.map((img, i) => (
                  <div key={(img._id || img.url) + i} className="relative rounded-xl overflow-hidden border">
                    <button
                      type="button"
                      onClick={() => rmImage(i)}
                      className="absolute right-2 top-2 z-10 rounded-md text-white text-xs px-2 py-1"
                      style={{ background: DANGER }}
                      title="Remove image (applies on Save)"
                      onMouseEnter={(e) => (e.currentTarget.style.background = DANGER_HOVER)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = DANGER)}
                    >
                      ✕
                    </button>

                    <img
                      src={toAbs(img.url)}
                      alt={img.alt || ""}
                      className="w-full h-36 object-cover"
                      onError={(e) => { e.currentTarget.style.display = "none"; }}
                    />

                    <div className="p-2 text-xs flex items-center gap-2 border-t">
                      <span className="opacity-60 shrink-0">Alt:</span>
                      <InputSm
                        value={img.alt || ""}
                        onChange={(e) => updImageAlt(i, e.target.value)}
                        placeholder="Alt text (optional)"
                      />
                    </div>
                  </div>
                ))}
                {!images.length && <div className="text-sm text-gray-500">No images uploaded</div>}
              </div>

              <UploadBox onUpload={doUpload} />
              <p className="text-xs text-gray-500 mt-2">
                Accepted: png, jpg, jpeg, webp, gif (≤ 2MB). Served from <code>/uploads/products/…</code>
              </p>
            </Section>

            {/* Actions (sticky) */}
            <div className="flex gap-3 sticky bottom-3 p-2 rounded-xl"
                 style={{ background: "rgba(243,245,248,0.9)", backdropFilter: "blur(6px)" }}>
              <BtnPrimary onClick={save}>Save</BtnPrimary>
              <BtnDanger onClick={openDelete}>Delete</BtnDanger>
              <Link to="/inventory/products">
                <BtnGhost>Back</BtnGhost>
              </Link>
            </div>
          </div>

          {/* Right: live summary */}
          <aside className="lg:col-span-1 space-y-4">
            <div className="rounded-2xl shadow-sm border border-gray-200 overflow-hidden" style={{ background: WHITE }}>
              <div className="p-4 md:p-5 space-y-4">
                <h3 className="font-semibold text-gray-800">Cost Summary</h3>
                <div className="rounded-xl p-4 border border-gray-200" style={{ background: CLOUD }}>
                  <div className="text-sm text-gray-600">Subtotal</div>
                  <div className="text-2xl font-semibold" style={{ color: NAVY }}>
                    {subtotal.toLocaleString("en-LK", { style: "currency", currency: "LKR" })}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">Artwork + Machine + Plate + Additional</div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-gray-200 py-3 text-center" style={{ background: WHITE }}>
                    <div className="text-xs text-gray-500">Qty</div>
                    <div className="font-semibold" style={{ color: NAVY }}>{form.qty || "-"}</div>
                  </div>
                  <div className="rounded-lg border border-gray-200 py-3 text-center" style={{ background: WHITE }}>
                    <div className="text-xs text-gray-500">Per Unit</div>
                    <div className="font-semibold" style={{ color: NAVY }}>
                      {perUnit ? perUnit.toLocaleString("en-LK", { style: "currency", currency: "LKR" }) : "-"}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-gray-500">
                  These numbers are for visibility only; final pricing rules remain on the server.
                </div>
              </div>
            </div>

            <div className="rounded-2xl shadow-sm border border-gray-200 overflow-hidden" style={{ background: WHITE }}>
              <div className="p-4 md:p-5">
                <h4 className="font-medium mb-2" style={{ color: NAVY }}>Quick Tips</h4>
                <ul className="list-disc pl-5 text-sm space-y-1 text-gray-700">
                  <li>Use clear names and sizes customers recognize.</li>
                  <li>Keep costs accurate; subtotal updates instantly.</li>
                  <li>Remove unused images here, then click Save.</li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Delete confirm modal */}
      <ConfirmModal
        open={confirm.open}
        title="Delete product"
        message={`Are you sure you want to delete "${product.productName}" and all child records? This cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={doDelete}
        onCancel={closeDelete}
      />
    </div>
  );
}

/* ===== Upload Box ===== */
function UploadBox({ onUpload }) {
  const [file, setFile] = useState(null);
  const [alt, setAlt] = useState("");

  const submit = (e) => {
    e.preventDefault();
    if (!file) return;
    onUpload(file, alt);
    setFile(null);
    setAlt("");
    e.target.reset();
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <input
        type="file"
        accept="image/*"
        onChange={(e) => setFile(e.target.files?.[0] || null)}
        className="block text-sm text-gray-700
                   file:mr-3 file:py-2.5 file:px-4
                   file:rounded-lg file:border-0
                   file:text-sm file:font-medium
                   file:text-white file:bg-[#0B2A6B]
                   hover:file:bg-[#0a235d]"
      />
      <Input
        placeholder="Alt text (optional)"
        value={alt}
        onChange={(e) => setAlt(e.target.value)}
        className="max-w-xs"
      />
      <BtnPrimary type="submit" disabled={!file}>Upload</BtnPrimary>
    </form>
  );
}
