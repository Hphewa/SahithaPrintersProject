import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createProduct, uploadProductImage } from "../../services/api";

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
    startByQuantity: "",   // optional; remove if unused in backend
    description: ""
  });

  // dynamic arrays
  const [paperOptions, setPaperOptions] = useState([{ paperType: "", paperPrice: "" }]);
  const [sizes, setSizes] = useState([""]);

  // NEW: files to upload (no URL inputs)
  const [imageFiles, setImageFiles] = useState([]);
  const [fileErrors, setFileErrors] = useState([]);
  const [saving, setSaving] = useState(false);

  const handleBase = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  const addPaper = () => setPaperOptions((p) => [...p, { paperType: "", paperPrice: "" }]);
  const rmPaper = (i) => setPaperOptions((p) => p.filter((_, idx) => idx !== i));

  const addSize = () => setSizes((p) => [...p, ""]);
  const rmSize = (i) => setSizes((p) => p.filter((_, idx) => idx !== i));

  // NEW: validate & capture files (2MB limit, common image types)
  const onFilesChange = (e) => {
    const files = Array.from(e.target.files || []);
    const maxSize = 2 * 1024 * 1024; // must match backend limit
    const errs = [];
    const valid = files.filter((f) => {
      const okType = /^image\/(png|jpe?g|webp|gif)$/i.test(f.type);
      const okSize = f.size <= maxSize;
      if (!okType) errs.push(`${f.name}: unsupported type`);
      if (!okSize) errs.push(`${f.name}: larger than 2MB`);
      return okType && okSize;
    });
    setFileErrors(errs);
    setImageFiles(valid);
  };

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
      // NOTE: do NOT send images[] here; we upload files after we get productId
    };

    try {
      setSaving(true);

      // 1) create the product base
      const created = await createProduct(payload);
      const productId = created?.productId || created?.data?.productId;
      if (!productId) throw new Error("Product created but no productId returned");

      // 2) upload each selected file
      for (const f of imageFiles) {
        await uploadProductImage(productId, f, form.productName);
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
          <label className="form-control">
            <span className="label-text">Product Name *</span>
            <input
              className="input input-bordered"
              name="productName"
              value={form.productName}
              onChange={handleBase}
              required
            />
          </label>

          <label className="form-control">
            <span className="label-text">Quantity (default pack) *</span>
            <input
              type="number"
              className="input input-bordered"
              name="qty"
              value={form.qty}
              onChange={handleBase}
              min="1"
              required
            />
          </label>

          <label className="form-control">
            <span className="label-text">Artwork Cost *</span>
            <input
              type="number"
              className="input input-bordered"
              name="artworkCost"
              value={form.artworkCost}
              onChange={handleBase}
              min="0"
              required
            />
          </label>

          <label className="form-control">
            <span className="label-text">Machine Cost *</span>
            <input
              type="number"
              className="input input-bordered"
              name="machineCost"
              value={form.machineCost}
              onChange={handleBase}
              min="0"
              required
            />
          </label>

          <label className="form-control">
            <span className="label-text">Plate Cost *</span>
            <input
              type="number"
              className="input input-bordered"
              name="plateCost"
              value={form.plateCost}
              onChange={handleBase}
              min="0"
              required
            />
          </label>

          <label className="form-control">
            <span className="label-text">Additional Cost</span>
            <input
              type="number"
              className="input input-bordered"
              name="additionalCost"
              value={form.additionalCost}
              onChange={handleBase}
              min="0"
            />
          </label>

          <label className="form-control md:col-span-2">
            <span className="label-text">Start By Quantity (optional)</span>
            <input
              type="number"
              className="input input-bordered"
              name="startByQuantity"
              value={form.startByQuantity}
              onChange={handleBase}
              min="0"
            />
          </label>

          <label className="form-control md:col-span-2">
            <span className="label-text">Description</span>
            <textarea
              className="textarea textarea-bordered"
              name="description"
              value={form.description}
              onChange={handleBase}
              rows={3}
            />
          </label>
        </div>

        {/* Paper Options */}
        <div className="card bg-base-200 p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-medium">Paper Options</h2>
            <button type="button" className="btn btn-sm" onClick={addPaper}>+ Add</button>
          </div>
          <div className="space-y-3">
            {paperOptions.map((p, i) => (
              <div key={i} className="grid md:grid-cols-3 gap-3">
                <input
                  className="input input-bordered"
                  placeholder="Paper Type (e.g., NineHeart 350gsm)"
                  value={p.paperType}
                  onChange={(e) => {
                    const v = e.target.value;
                    setPaperOptions((prev) => prev.map((row, idx) => idx === i ? { ...row, paperType: v } : row));
                  }}
                />
                <input
                  type="number"
                  className="input input-bordered"
                  placeholder="Paper Price"
                  value={p.paperPrice}
                  min="0"
                  onChange={(e) => {
                    const v = e.target.value;
                    setPaperOptions((prev) => prev.map((row, idx) => idx === i ? { ...row, paperPrice: v } : row));
                  }}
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
                  onChange={(e) => {
                    const v = e.target.value;
                    setSizes((prev) => prev.map((row, idx) => idx === i ? v : row));
                  }}
                />
                <button type="button" className="btn btn-error" onClick={() => rmSize(i)}>Remove</button>
              </div>
            ))}
          </div>
        </div>

        {/* Photos (file upload) */}
        <div className="card bg-base-200 p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-medium">Photos</h2>
          </div>

          <input
            type="file"
            accept="image/*"
            multiple
            className="file-input file-input-bordered w-full"
            onChange={onFilesChange}
          />

          {fileErrors.length > 0 && (
            <ul className="mt-2 text-sm text-error list-disc list-inside">
              {fileErrors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          )}

          {imageFiles.length > 0 && (
            <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3">
              {imageFiles.map((f, i) => (
                <div key={i} className="border rounded-md p-2">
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
          )}
        </div>

        <div className="flex gap-3">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save Product"}
          </button>
          <button type="button" className="btn" onClick={() => navigate(-1)} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
