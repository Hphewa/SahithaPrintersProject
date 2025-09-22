// frontend/src/pages/inventory/ProductCreate.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createProduct, uploadProductImage, fetchPaperBoardOptions } from "../../services/api";

/* ===== Brand ===== */
const NAVY  = "#0B2A6B";
const CLOUD = "#F3F5F8";
const WHITE = "#FFFFFF";

/* ===== Reusable UI (define OUTSIDE to keep focus) ===== */
function Section({ accent = NAVY, children }) {
  return (
    <div className="rounded-2xl shadow-sm border border-gray-200 overflow-hidden bg-white">
      <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${accent}, ${NAVY})` }} />
      <div className="p-4 md:p-5">{children}</div>
    </div>
  );
}
const Label   = ({ children }) => <span className="block text-sm text-gray-700 mb-1">{children}</span>;
function Input(props) {
  return (
    <input
      {...props}
      className={`w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#0B2A6B] focus:border-[#0B2A6B] ${props.className || ""}`}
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
      className={`px-5 py-2.5 rounded-lg text-white shadow-sm transition disabled:opacity-60 bg-[#0B2A6B] hover:bg-[#0a235d] ${className}`}
    >
      {children}
    </button>
  );
}
function BtnGhost({ children, className = "", ...props }) {
  return (
    <button
      {...props}
      className={`px-5 py-2.5 rounded-lg border transition ${className}`}
      style={{ color: NAVY, borderColor: NAVY, background: WHITE }}
      onMouseEnter={(e) => (e.currentTarget.style.background = CLOUD)}
      onMouseLeave={(e) => (e.currentTarget.style.background = WHITE)}
    >
      {children}
    </button>
  );
}

/* ===== Page ===== */
export default function ProductCreate() {
  const navigate = useNavigate();

  // base fields (Removed startByQuantity)
  const [form, setForm] = useState({
    productName: "",
    artworkCost: "",
    machineCost: "",
    plateCost: "",
    additionalCost: 0,
    qty: "",
    description: "",
  });

  // dynamic arrays
  const [paperOptions, setPaperOptions] = useState([{ paperType: "", paperPrice: "" }]);
  const [sizes, setSizes] = useState([""]);

  // images
  const [imageFiles, setImageFiles] = useState([]);
  const [fileErrors, setFileErrors] = useState([]);
  const [saving, setSaving] = useState(false);

  // catalog from RawMaterial
  const [catalog, setCatalog] = useState([]); // [{id,name,brand,uom,category,label}]
  const labelByName = useMemo(() => {
    const m = new Map();
    for (const it of catalog) m.set(it.name, it.label);
    return m;
  }, [catalog]);

  useEffect(() => {
    (async () => {
      try {
        const list = await fetchPaperBoardOptions();
        setCatalog(Array.isArray(list) ? list : []);
      } catch (e) {
        console.error(e);
      }
    })();
  }, []);

  /* ---------- helpers ---------- */
  const handleBase = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };
  const trimOnBlur = (e) => {
    const { name, value } = e.target;
    if (typeof value === "string") setForm((p) => ({ ...p, [name]: value.trim() }));
  };

  const addPaper = () => setPaperOptions((p) => [...p, { paperType: "", paperPrice: "" }]);
  const rmPaper  = (i) => setPaperOptions((p) => p.filter((_, idx) => idx !== i));
  const setPaperField = (i, k, v) =>
    setPaperOptions((prev) => prev.map((row, idx) => (idx === i ? { ...row, [k]: v } : row)));

  const addSize = () => setSizes((p) => [...p, ""]);
  const rmSize  = (i) => setSizes((p) => p.filter((_, idx) => idx !== i));

  // files
  const fileKey = (f) => `${f.name}|${f.size}|${f.lastModified}`;
  const dedupeFiles = (arr) => {
    const seen = new Set(), out = [];
    for (const f of arr) { const k = fileKey(f); if (!seen.has(k)) { seen.add(k); out.push(f); } }
    return out;
  };
  const onFilesChange = (e) => {
    const picked = Array.from(e.target.files || []);
    const maxSize = 2 * 1024 * 1024;
    const errs = [];
    const valid = picked.filter((f) => {
      const okType = /^image\/(png|jpe?g|webp|gif)$/i.test(f.type);
      const okSize = f.size <= maxSize;
      if (!okType) errs.push(`${f.name}: unsupported type`);
      if (!okSize) errs.push(`${f.name}: larger than 2MB`);
      return okType && okSize;
    });
    setFileErrors(errs);
    setImageFiles((prev) => dedupeFiles([...prev, ...valid]));
    e.target.value = "";
  };
  const removeOneFile = (idx) => setImageFiles((prev) => prev.filter((_, i) => i !== idx));
  const clearAllFiles  = () => { setImageFiles([]); setFileErrors([]); };

  /* ---------- validation + cost math ---------- */
  const num = (v) => (v === "" || v === undefined || v === null ? 0 : Number(v));
  const subtotal = useMemo(
    () => num(form.artworkCost) + num(form.machineCost) + num(form.plateCost) + num(form.additionalCost),
    [form.artworkCost, form.machineCost, form.plateCost, form.additionalCost]
  );
  const qty = useMemo(() => Math.max(0, Number(form.qty || 0)), [form.qty]);
  const perUnit = useMemo(() => (qty > 0 ? subtotal / qty : 0), [subtotal, qty]);

  const fieldErrors = useMemo(() => {
    const fe = {};
    if (!form.productName || form.productName.trim().length < 2) fe.productName = "Product name must be at least 2 characters.";
    if (!qty) fe.qty = "Quantity is required and must be > 0.";
    ["artworkCost", "machineCost", "plateCost"].forEach((k) => {
      const v = form[k];
      if (v === "" || isNaN(Number(v)) || Number(v) < 0) fe[k] = "Required and must be ≥ 0.";
    });
    if (form.additionalCost !== "" && Number(form.additionalCost) < 0) fe.additionalCost = "Must be ≥ 0.";
    return fe;
  }, [form, qty]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (Object.keys(fieldErrors).length) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const payload = {
      ...form,
      productName: form.productName.trim(),
      artworkCost: +form.artworkCost,
      machineCost: +form.machineCost,
      plateCost: +form.plateCost,
      additionalCost: +form.additionalCost || 0,
      qty: +form.qty,
      // startByQuantity removed
      paperOptions: paperOptions
        .filter((p) => p.paperType && p.paperPrice !== "")
        .map((p) => ({ paperType: p.paperType.trim(), paperPrice: +p.paperPrice })),
      sizes: sizes.filter((s) => s && s.trim().length > 0).map((s) => s.trim()),
    };

    try {
      setSaving(true);
      const created = await createProduct(payload);
      const productId = created?.productId || created?.data?.productId;
      if (!productId) throw new Error("Product created but no productId returned");

      if (imageFiles.length) {
        await Promise.all(imageFiles.map((f) => uploadProductImage(productId, f, form.productName)));
      }

      alert("Product created successfully");
      navigate("/inventory/products");
    } catch (err) {
      console.error(err);
      alert(err?.response?.data?.message || err.message || "Failed to create product");
    } finally {
      setSaving(false);
    }
  };

  /* ---------- UI ---------- */
  return (
    <div className="min-h-screen" style={{ background: CLOUD }}>
      <div className="px-4 md:px-6 py-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-sm" style={{ background: "#ECF3FF", color: NAVY }}>
              New Product
            </span>
            <p className="hidden md:block text-sm text-gray-600">Fill essentials, attach photos, and review totals.</p>
          </div>
        </div>

        {/* Content grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: form */}
          <form onSubmit={onSubmit} className="lg:col-span-2 space-y-6">
            {/* Basics */}
            <Section>
              <h2 className="font-semibold text-gray-800 mb-4">Basics</h2>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <Label>Product Name *</Label>
                  <Input
                    name="productName"
                    value={form.productName}
                    onChange={handleBase}
                    onBlur={trimOnBlur}
                    placeholder="e.g., Business Card, Flyer, Sticker…"
                  />
                  {fieldErrors.productName && <p className="text-xs text-red-600 mt-1">{fieldErrors.productName}</p>}
                </div>

                <div>
                  <Label>Quantity (default pack) *</Label>
                  <div className="flex">
                    <Input type="number" name="qty" value={form.qty} onChange={handleBase} min="1" className="rounded-r-none" />
                    <div className="px-3 flex items-center rounded-r-lg border border-l-0 text-sm" style={{ borderColor: "#D1D5DB", background: CLOUD, color: "#111827" }}>
                      units
                    </div>
                  </div>
                  {fieldErrors.qty && <p className="text-xs text-red-600 mt-1">{fieldErrors.qty}</p>}
                </div>

                <div className="md:col-span-2">
                  <Label>Description</Label>
                  <Textarea
                    name="description"
                    value={form.description}
                    onChange={handleBase}
                    onBlur={trimOnBlur}
                    rows={3}
                    placeholder="Notes visible to internal team"
                  />
                </div>
              </div>
            </Section>

            {/* Costs */}
            <Section accent="#22C55E">
              <h2 className="font-semibold text-gray-800 mb-4">Costs (LKR)</h2>
              <div className="grid md:grid-cols-2 gap-4">
                {[
                  { key: "artworkCost", label: "Artwork Cost *" },
                  { key: "machineCost", label: "Machine Cost *" },
                  { key: "plateCost", label: "Plate Cost *" },
                  { key: "additionalCost", label: "Additional Cost" },
                ].map(({ key, label }) => (
                  <div key={key}>
                    <Label>{label}</Label>
                    <div className="flex">
                      <div className="px-3 flex items-center rounded-l-lg border text-sm" style={{ borderColor: "#D1D5DB", background: CLOUD, color: "#111827" }}>
                        LKR
                      </div>
                      <Input type="number" min="0" name={key} value={form[key]} onChange={handleBase} className="rounded-l-none" />
                    </div>
                    {fieldErrors[key] && <p className="text-xs text-red-600 mt-1">{fieldErrors[key]}</p>}
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-2">Tip: Keep “Additional Cost” for one-off items (lamination, special packing).</p>
            </Section>

            {/* Paper Options */}
            <Section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-gray-800">Paper / Board Options</h2>
                <BtnGhost type="button" onClick={addPaper}>+ Add</BtnGhost>
              </div>

              <datalist id="paperBoardList">
                {catalog.map((opt) => (
                  <option key={opt.id} value={opt.name}>{opt.label}</option>
                ))}
              </datalist>

              <div className="space-y-3">
                {paperOptions.map((p, i) => (
                  <div key={i} className="grid md:grid-cols-3 gap-3">
                    <div>
                      <Input
                        placeholder="Type (pick from suggestions)"
                        list="paperBoardList"
                        value={p.paperType}
                        onChange={(e) => setPaperField(i, "paperType", e.target.value)}
                        onBlur={(e) => setPaperField(i, "paperType", e.target.value.trim())}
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
                        placeholder="Paper Price"
                        value={p.paperPrice}
                        min="0"
                        onChange={(e) => setPaperField(i, "paperPrice", e.target.value)}
                        className="rounded-l-none"
                      />
                    </div>

                    <BtnGhost type="button" onClick={() => rmPaper(i)}>Remove</BtnGhost>
                  </div>
                ))}
              </div>
            </Section>

            {/* Sizes */}
            <Section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-gray-800">Sizes</h2>
                <BtnGhost type="button" onClick={addSize}>+ Add</BtnGhost>
              </div>
              <div className="space-y-3">
                {sizes.map((s, i) => (
                  <div key={i} className="grid md:grid-cols-3 gap-3">
                    <Input
                      className="md:col-span-2"
                      placeholder='e.g., 3.5" × 2" | A5 | 10 × 15 cm'
                      value={s}
                      onChange={(e) => setSizes((prev) => prev.map((row, idx) => (idx === i ? e.target.value : row)))}
                      onBlur={(e) => setSizes((prev) => prev.map((row, idx) => (idx === i ? e.target.value.trim() : row)))}
                    />
                    <BtnGhost type="button" onClick={() => rmSize(i)}>Remove</BtnGhost>
                  </div>
                ))}
              </div>
            </Section>

            {/* Photos */}
            <Section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-gray-800">Photos</h2>
                {imageFiles.length > 0 && <span className="text-sm text-gray-600">{imageFiles.length} selected</span>}
              </div>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={onFilesChange}
                className="block w-full text-sm text-gray-700
                           file:mr-4 file:py-2.5 file:px-4
                           file:rounded-lg file:border-0
                           file:text-sm file:font-medium
                           file:text-white file:bg-[#0B2A6B]
                           hover:file:bg-[#0a235d]"
              />
              {fileErrors.length > 0 && (
                <ul className="mt-2 text-sm text-red-600 list-disc list-inside">
                  {fileErrors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              )}
              {imageFiles.length > 0 && (
                <>
                  <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3">
                    {imageFiles.map((f, i) => (
                      <div key={`${f.name}-${i}`} className="border border-gray-200 rounded-lg p-2 relative">
                        <button type="button" onClick={() => removeOneFile(i)} className="absolute right-2 top-2 px-2 py-1 rounded-md text-white text-xs bg-[#0B2A6B]">
                          ✕
                        </button>
                        <img
                          src={URL.createObjectURL(f)}
                          alt={f.name}
                          className="w-full aspect-square object-cover rounded"
                          onLoad={(e) => URL.revokeObjectURL(e.currentTarget.src)}
                        />
                        <p className="mt-1 text-xs truncate">{f.name}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3">
                    <BtnGhost type="button" onClick={clearAllFiles}>Clear all photos</BtnGhost>
                  </div>
                </>
              )}
            </Section>

            {/* Actions */}
            <div className="flex gap-3 sticky bottom-3 p-2 rounded-xl" style={{ background: "rgba(243,245,248,0.9)", backdropFilter: "blur(6px)" }}>
              <BtnPrimary type="submit" disabled={saving}>{saving ? "Saving..." : "Save Product"}</BtnPrimary>
              <BtnGhost type="button" onClick={() => navigate(-1)} disabled={saving}>Cancel</BtnGhost>
            </div>
          </form>

          {/* Right: live summary */}
          <aside className="lg:col-span-1">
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
                    <div className="font-semibold" style={{ color: NAVY }}>{qty || "-"}</div>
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

            <div className="mt-4 rounded-2xl shadow-sm border border-gray-200 overflow-hidden" style={{ background: WHITE }}>
              <div className="p-4 md:p-5">
                <h4 className="font-medium mb-2" style={{ color: NAVY }}>Before saving</h4>
                <ul className="list-disc pl-5 text-sm space-y-1 text-gray-700">
                  <li>Correct quantity & measuring units in description.</li>
                  <li>At least one paper/board option (if applicable).</li>
                  <li>Attach 1–4 clear photos (≤ 2MB each).</li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
