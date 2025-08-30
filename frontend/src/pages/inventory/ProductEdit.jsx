import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { getProduct, updateProduct, deleteProduct, uploadProductImage } from "../../services/api";

export default function ProductEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [product, setProduct] = useState(null);
  const [papers, setPapers] = useState([]);
  const [sizes, setSizes] = useState([]);
  const [images, setImages] = useState([]);

  // local form state for base fields
  const [form, setForm] = useState({
    productName: "",
    artworkCost: 0,
    machineCost: 0,
    plateCost: 0,
    additionalCost: 0,
    qty: 1,
    description: ""
  });

  const load = async () => {
    try {
      setLoading(true);
      const res = await getProduct(id);
      setProduct(res.product);
      setForm({
        productName: res.product.productName || "",
        artworkCost: res.product.artworkCost ?? 0,
        machineCost: res.product.machineCost ?? 0,
        plateCost: res.product.plateCost ?? 0,
        additionalCost: res.product.additionalCost ?? 0,
        qty: res.product.qty ?? 1,
        description: res.product.description || ""
      });
      setPapers(res.papers || []);
      setSizes(res.sizes?.map(s => s.size) || []);
      setImages(res.images || []);
      setErr("");
    } catch (e) {
      setErr(e.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm(p => ({ ...p, [name]: name === "productName" || name === "description" ? value : Number(value) }));
  };

  const save = async () => {
    try {
      await updateProduct(id, {
        ...form,
        // send replacement arrays (backend replaces when present)
        paperOptions: papers.map(p => ({ paperType: p.paperType, paperPrice: Number(p.paperPrice) })),
        sizes: sizes,
        images: images.map(im => ({ url: im.url, alt: im.alt || "" })), // keep existing
      });
      alert("Saved");
      load();
    } catch (e) {
      alert(e.message || "Failed to save");
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete "${product.productName}" and all child records?`)) return;
    try {
      await deleteProduct(id);
      nav("/inventory/products");
    } catch (e) {
      alert(e.message || "Failed to delete");
    }
  };

  const addPaper = () => setPapers(p => [...p, { paperType: "", paperPrice: 0 }]);
  const rmPaper = (i) => setPapers(p => p.filter((_, idx) => idx !== i));
  const updPaper = (i, k, v) => setPapers(p => p.map((row, idx) => idx === i ? { ...row, [k]: k === "paperPrice" ? Number(v) : v } : row));

  const addSize = () => setSizes(s => [...s, ""]);
  const rmSize = (i) => setSizes(s => s.filter((_, idx) => idx !== i));
  const updSize = (i, v) => setSizes(s => s.map((row, idx) => idx === i ? v : row));

  const doUpload = async (file, alt) => {
    try {
      await uploadProductImage(id, file, alt);
      await load();
    } catch (e) {
      alert(e.message || "Image upload failed");
    }
  };

  if (loading) return <div className="p-6">Loading…</div>;
  if (err) return <div className="p-6 text-red-600">{err}</div>;
  if (!product) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Edit Product</h1>
          <p className="text-sm opacity-70">ID: {product._id}</p>
        </div>
        <div className="flex gap-2">
          <Link className="btn" to="/inventory/products">Back</Link>
          <button className="btn btn-danger" onClick={remove}>Delete</button>
          <button className="btn btn-primary" onClick={save}>Save</button>
        </div>
      </div>

      {/* base fields */}
      <div className="grid md:grid-cols-2 gap-4 bg-white rounded-2xl p-4 shadow mb-6">
        <label className="flex flex-col gap-1">
          <span className="text-sm">Product Name</span>
          <input className="input" name="productName" value={form.productName} onChange={onChange} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Quantity</span>
          <input className="input" type="number" name="qty" value={form.qty} onChange={onChange} min={1} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Artwork Cost</span>
          <input className="input" type="number" name="artworkCost" value={form.artworkCost} onChange={onChange} min={0} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Machine Cost</span>
          <input className="input" type="number" name="machineCost" value={form.machineCost} onChange={onChange} min={0} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Plate Cost</span>
          <input className="input" type="number" name="plateCost" value={form.plateCost} onChange={onChange} min={0} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Additional Cost</span>
          <input className="input" type="number" name="additionalCost" value={form.additionalCost} onChange={onChange} min={0} />
        </label>
        <label className="md:col-span-2 flex flex-col gap-1">
          <span className="text-sm">Description</span>
          <textarea className="input min-h-[90px]" name="description" value={form.description} onChange={onChange} />
        </label>
      </div>

      {/* papers */}
      <div className="bg-white rounded-2xl p-4 shadow mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Paper Options</h2>
          <button className="btn btn-sm" onClick={addPaper}>+ Add</button>
        </div>
        <div className="grid gap-3">
          {papers.map((p, i) => (
            <div key={i} className="grid grid-cols-[1fr_140px_auto] gap-2">
              <input className="input" placeholder="Type (eg. Art Card 200gsm)" value={p.paperType} onChange={e => updPaper(i, "paperType", e.target.value)} />
              <input className="input" type="number" placeholder="Price" value={p.paperPrice} onChange={e => updPaper(i, "paperPrice", e.target.value)} />
              <button className="btn btn-danger" onClick={() => rmPaper(i)}>Remove</button>
            </div>
          ))}
          {!papers.length && <div className="text-sm opacity-60">No paper options</div>}
        </div>
      </div>

      {/* sizes */}
      <div className="bg-white rounded-2xl p-4 shadow mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Sizes</h2>
          <button className="btn btn-sm" onClick={addSize}>+ Add</button>
        </div>
        <div className="grid gap-3">
          {sizes.map((s, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto] gap-2">
              <input className="input" placeholder="eg. 3.5 x 2 in" value={s} onChange={e => updSize(i, e.target.value)} />
              <button className="btn btn-danger" onClick={() => rmSize(i)}>Remove</button>
            </div>
          ))}
          {!sizes.length && <div className="text-sm opacity-60">No sizes</div>}
        </div>
      </div>

      {/* images */}
      <div className="bg-white rounded-2xl p-4 shadow">
        <h2 className="font-semibold mb-3">Images</h2>

        {/* list */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-4">
          {images.map(img => (
            <div key={img._id} className="rounded-xl overflow-hidden border">
              <img src={img.url} alt={img.alt || ""} className="w-full h-32 object-cover" />
              <div className="p-2 text-xs">{img.alt || <span className="opacity-50">No alt</span>}</div>
            </div>
          ))}
          {!images.length && <div className="text-sm opacity-60">No images uploaded</div>}
        </div>

        {/* upload */}
        <UploadBox onUpload={doUpload} />
        <p className="text-xs opacity-70 mt-2">Accepted: png, jpg, jpeg, webp, gif (≤ 2MB). Served from <code>/uploads/products/…</code></p>
      </div>
    </div>
  );
}

// small helper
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
        onChange={e => setFile(e.target.files?.[0] || null)}
        className="file:mr-3 file:btn"
      />
      <input
        className="input"
        placeholder="Alt text (optional)"
        value={alt}
        onChange={e => setAlt(e.target.value)}
      />
      <button className="btn btn-primary" type="submit" disabled={!file}>Upload</button>
    </form>
  );
}
