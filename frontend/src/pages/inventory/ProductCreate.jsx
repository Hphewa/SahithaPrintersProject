import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createProduct, uploadProductImage } from "../../services/api";
import { fetchPaperBoardOptions } from "../../services/api";

export default function ProductCreate() {
  const navigate = useNavigate();

  // base fields
  const [form, setForm] = useState({
    productName: "",
    artworkCost: "",
    machineCost: "",
    plateCost: "",
    additionalCost: 0,
    qty: "",
    startByQuantity: "",
    description: "",
  });

  // dynamic arrays
  const [paperOptions, setPaperOptions] = useState([{ paperType: "", paperPrice: "" }]);
  const [sizes, setSizes] = useState([""]);

  // images (multi-batch)
  const [imageFiles, setImageFiles] = useState([]);
  const [fileErrors, setFileErrors] = useState([]);
  const [saving, setSaving] = useState(false);

  // ✅ NEW: catalog from RawMaterial (Paper & Board)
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
        setCatalog(list);
      } catch (e) {
        console.error(e);
      }
    })();
  }, []);

  const handleBase = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  const addPaper = () => setPaperOptions((p) => [...p, { paperType: "", paperPrice: "" }]);
  const rmPaper = (i) => setPaperOptions((p) => p.filter((_, idx) => idx !== i));
  const setPaperField = (i, k, v) =>
    setPaperOptions((prev) => prev.map((row, idx) => (idx === i ? { ...row, [k]: v } : row)));

  const addSize = () => setSizes((p) => [...p, ""]);
  const rmSize = (i) => setSizes((p) => p.filter((_, idx) => idx !== i));

  // files
  const fileKey = (f) => `${f.name}|${f.size}|${f.lastModified}`;
  const dedupeFiles = (arr) => {
    const seen = new Set();
    const out = [];
    for (const f of arr) {
      const k = fileKey(f);
      if (!seen.has(k)) { seen.add(k); out.push(f); }
    }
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
  const clearAllFiles = () => { setImageFiles([]); setFileErrors([]); };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const payload = {
      ...form,
      artworkCost: +form.artworkCost,
      machineCost: +form.machineCost,
      plateCost: +form.plateCost,
      additionalCost: +form.additionalCost || 0,
      qty: +form.qty,
      startByQuantity: form.startByQuantity ? +form.startByQuantity : undefined,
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
      navigate("/inventory");
    } catch (err) {
      console.error(err);
      alert(err?.response?.data?.message || err.message || "Failed to create product");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-semibold mb-6">Add Product</h1>

      <form className="space-y-6" onSubmit={onSubmit}>
        {/* Base fields */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* ...unchanged base inputs (name, costs, qty, etc.) ... */}
          <label className="form-control">
            <span className="label-text">Product Name *</span>
            <input className="input input-bordered" name="productName" value={form.productName} onChange={handleBase} required />
          </label>
          <label className="form-control">
            <span className="label-text">Quantity (default pack) *</span>
            <input type="number" className="input input-bordered" name="qty" value={form.qty} onChange={handleBase} min="1" required />
          </label>
          <label className="form-control">
            <span className="label-text">Artwork Cost *</span>
            <input type="number" className="input input-bordered" name="artworkCost" value={form.artworkCost} onChange={handleBase} min="0" required />
          </label>
          <label className="form-control">
            <span className="label-text">Machine Cost *</span>
            <input type="number" className="input input-bordered" name="machineCost" value={form.machineCost} onChange={handleBase} min="0" required />
          </label>
          <label className="form-control">
            <span className="label-text">Plate Cost *</span>
            <input type="number" className="input input-bordered" name="plateCost" value={form.plateCost} onChange={handleBase} min="0" required />
          </label>
          <label className="form-control">
            <span className="label-text">Additional Cost</span>
            <input type="number" className="input input-bordered" name="additionalCost" value={form.additionalCost} onChange={handleBase} min="0" />
          </label>
          <label className="form-control md:col-span-2">
            <span className="label-text">Start By Quantity (optional)</span>
            <input type="number" className="input input-bordered" name="startByQuantity" value={form.startByQuantity} onChange={handleBase} min="0" />
          </label>
          <label className="form-control md:col-span-2">
            <span className="label-text">Description</span>
            <textarea className="textarea textarea-bordered" name="description" value={form.description} onChange={handleBase} rows={3} />
          </label>
        </div>

        {/* Paper Options with suggestions from RawMaterial */}
        <div className="card bg-base-200 p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-medium">Paper Options</h2>
            <button type="button" className="btn btn-sm" onClick={addPaper}>+ Add</button>
          </div>

          {/* datalist provides searchable suggestions while allowing free text */}
          <datalist id="paperBoardList">
            {catalog.map(opt => (
              <option key={opt.id} value={opt.name}>{opt.label}</option>
            ))}
          </datalist>

          <div className="space-y-3">
            {paperOptions.map((p, i) => (
              <div key={i} className="grid md:grid-cols-3 gap-3">
                <div className="relative">
                  <input
                    className="input input-bordered w-full"
                    placeholder="Type (pick from suggestions)"
                    list="paperBoardList"
                    value={p.paperType}
                    onChange={(e) => setPaperField(i, "paperType", e.target.value)}
                  />
                  {p.paperType && labelByName.get(p.paperType) && (
                    <div className="text-xs mt-1 opacity-70">{labelByName.get(p.paperType)}</div>
                  )}
                </div>

                <input
                  type="number"
                  className="input input-bordered"
                  placeholder="Paper Price"
                  value={p.paperPrice}
                  min="0"
                  onChange={(e) => setPaperField(i, "paperPrice", e.target.value)}
                />
                <button type="button" className="btn btn-error" onClick={() => rmPaper(i)}>Remove</button>
              </div>
            ))}
          </div>
        </div>

        {/* Sizes */}
        <div className="card bg-base-200 p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-medium">Sizes</h2>
            <button type="button" className="btn btn-sm" onClick={addSize}>+ Add</button>
          </div>
          <div className="space-y-3">
            {sizes.map((s, i) => (
              <div key={i} className="grid md:grid-cols-3 gap-3">
                <input
                  className="input input-bordered md:col-span-2"
                  placeholder='e.g., "3.5x2 in"'
                  value={s}
                  onChange={(e) => setSizes((prev) => prev.map((row, idx) => (idx === i ? e.target.value : row)))}
                />
                <button type="button" className="btn btn-error" onClick={() => rmSize(i)}>Remove</button>
              </div>
            ))}
          </div>
        </div>

        {/* Photos (unchanged multi-select UI) */}
        <div className="card bg-base-200 p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-medium">Photos</h2>
            {imageFiles.length > 0 && (<span className="text-sm opacity-75">{imageFiles.length} selected</span>)}
          </div>
          <input type="file" accept="image/*" multiple className="file-input file-input-bordered w-full" onChange={onFilesChange} />
          {fileErrors.length > 0 && (
            <ul className="mt-2 text-sm text-error list-disc list-inside">
              {fileErrors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          )}
          {imageFiles.length > 0 && (
            <>
              <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3">
                {imageFiles.map((f, i) => (
                  <div key={`${f.name}-${i}`} className="border rounded-md p-2 relative">
                    <button type="button" className="btn btn-xs btn-error absolute right-2 top-2" onClick={() => removeOneFile(i)}>✕</button>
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
                <button type="button" className="btn btn-sm" onClick={clearAllFiles}>Clear all photos</button>
              </div>
            </>
          )}
        </div>

        <div className="flex gap-3">
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save Product"}</button>
          <button type="button" className="btn" onClick={() => navigate(-1)} disabled={saving}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
