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

function toAbs(url) {
  if (!url) return url;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE}${url.startsWith("/") ? url : `/${url}`}`;
}

// 👇 turn absolute back into relative before saving (so backend stores /uploads/…)
function toRel(url) {
  if (!url) return url;
  const base = String(API_BASE).replace(/\/$/, "");
  return url.startsWith(base) ? url.slice(base.length) : url;
}

export default function ProductEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [product, setProduct] = useState(null);
  const [papers, setPapers] = useState([]);
  const [sizes, setSizes] = useState([]);
  const [images, setImages] = useState([]);

  // ✅ NEW: raw material catalog (Paper & Board)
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
      setErr(e.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [id]);

  const onChange = (e) => {
    const { name, value } = e.target;
    const asNum = [
      "artworkCost",
      "machineCost",
      "plateCost",
      "additionalCost",
      "qty",
      "startByQuantity",
    ].includes(name);
    setForm((p) => ({ ...p, [name]: asNum ? Number(value) : value }));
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
        // 👇 Only current images remain; normalize url to relative
        images: images.map((im) => ({ url: toRel(im.url), alt: im.alt || "" })),
      });
      alert("Saved");
      load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message || "Failed to save");
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete "${product.productName}" and all child records?`))
      return;
    try {
      await deleteProduct(id);
      nav("/inventory/products");
    } catch (e) {
      alert(e?.response?.data?.message || e.message || "Failed to delete");
    }
  };

  const addPaper = () => setPapers((p) => [...p, { paperType: "", paperPrice: 0 }]);
  const rmPaper = (i) => setPapers((p) => p.filter((_, idx) => idx !== i));
  const updPaper = (i, k, v) =>
    setPapers((p) =>
      p.map((row, idx) =>
        idx === i ? { ...row, [k]: k === "paperPrice" ? Number(v) : v } : row
      )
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

  // 👇 NEW: remove one image locally (persist on Save)
  const rmImage = (i) => setImages((arr) => arr.filter((_, idx) => idx !== i));
  const updImageAlt = (i, v) =>
    setImages((arr) => arr.map((im, idx) => (idx === i ? { ...im, alt: v } : im)));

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
          <Link className="btn" to="/inventory/products">
            Back
          </Link>
          <button className="btn btn-danger" onClick={remove}>
            Delete
          </button>
          <button className="btn btn-primary" onClick={save}>
            Save
          </button>
        </div>
      </div>

      {/* base fields (unchanged) */}
      <div className="grid md:grid-cols-2 gap-4 bg-white rounded-2xl p-4 shadow mb-6">
        <label className="flex flex-col gap-1">
          <span className="text-sm">Product Name</span>
          <input
            className="input"
            name="productName"
            value={form.productName}
            onChange={onChange}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Quantity</span>
          <input
            className="input"
            type="number"
            name="qty"
            value={form.qty}
            onChange={onChange}
            min={1}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Artwork Cost</span>
          <input
            className="input"
            type="number"
            name="artworkCost"
            value={form.artworkCost}
            onChange={onChange}
            min={0}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Machine Cost</span>
          <input
            className="input"
            type="number"
            name="machineCost"
            value={form.machineCost}
            onChange={onChange}
            min={0}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Plate Cost</span>
          <input
            className="input"
            type="number"
            name="plateCost"
            value={form.plateCost}
            onChange={onChange}
            min={0}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Additional Cost</span>
          <input
            className="input"
            type="number"
            name="additionalCost"
            value={form.additionalCost}
            onChange={onChange}
            min={0}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Start By Quantity</span>
          <input
            className="input"
            type="number"
            name="startByQuantity"
            value={form.startByQuantity}
            onChange={onChange}
            min={0}
          />
        </label>
        <label className="md:col-span-2 flex flex-col gap-1">
          <span className="text-sm">Description</span>
          <textarea
            className="input min-h-[90px]"
            name="description"
            value={form.description}
            onChange={onChange}
          />
        </label>
      </div>

      {/* ✅ papers with suggestions */}
      <div className="bg-white rounded-2xl p-4 shadow mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Paper Options</h2>
          <button className="btn btn-sm" onClick={addPaper}>
            + Add
          </button>
        </div>

        <datalist id="paperBoardList">
          {catalog.map((opt) => (
            <option key={opt.id} value={opt.name}>
              {opt.label}
            </option>
          ))}
        </datalist>

        <div className="grid gap-3">
          {papers.map((p, i) => (
            <div key={i} className="grid grid-cols-[1fr_140px_auto] gap-2">
              <div className="flex flex-col">
                <input
                  className="input"
                  placeholder="Type (pick from suggestions)"
                  list="paperBoardList"
                  value={p.paperType}
                  onChange={(e) => updPaper(i, "paperType", e.target.value)}
                />
                {p.paperType && labelByName.get(p.paperType) && (
                  <span className="text-xs opacity-70 mt-1">
                    {labelByName.get(p.paperType)}
                  </span>
                )}
              </div>
              <input
                className="input"
                type="number"
                placeholder="Price"
                value={p.paperPrice}
                onChange={(e) => updPaper(i, "paperPrice", e.target.value)}
              />
              <button className="btn btn-danger" onClick={() => rmPaper(i)}>
                Remove
              </button>
            </div>
          ))}
          {!papers.length && (
            <div className="text-sm opacity-60">No paper options</div>
          )}
        </div>
      </div>

      {/* sizes */}
      <div className="bg-white rounded-2xl p-4 shadow mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Sizes</h2>
          <button className="btn btn-sm" onClick={addSize}>
            + Add
          </button>
        </div>
        <div className="grid gap-3">
          {sizes.map((s, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto] gap-2">
              <input
                className="input"
                placeholder="eg. 3.5 x 2 in"
                value={s}
                onChange={(e) => updSize(i, e.target.value)}
              />
              <button className="btn btn-danger" onClick={() => rmSize(i)}>
                Remove
              </button>
            </div>
          ))}
          {!sizes.length && (
            <div className="text-sm opacity-60">No sizes</div>
          )}
        </div>
      </div>

      {/* images */}
      <div className="bg-white rounded-2xl p-4 shadow">
        <h2 className="font-semibold mb-3">Images</h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-4">
          {images.map((img, i) => (
            <div key={(img._id || img.url) + i} className="relative rounded-xl overflow-hidden border">
              {/* ✖ delete */}
              <button
                type="button"
                onClick={() => rmImage(i)}
                className="absolute right-2 top-2 z-10 rounded-full bg-white/85 hover:bg-white px-2 py-1 text-xs shadow"
                title="Remove this image (will apply on Save)"
              >
                ✕
              </button>

              <img
                src={toAbs(img.url)}
                alt={img.alt || ""}
                className="w-full h-32 object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />

              <div className="p-2 text-xs flex items-center gap-2 border-t">
                <span className="opacity-60 shrink-0">Alt:</span>
                <input
                  className="input input-sm grow"
                  value={img.alt || ""}
                  onChange={(e) => updImageAlt(i, e.target.value)}
                  placeholder="Alt text (optional)"
                />
              </div>
            </div>
          ))}
          {!images.length && (
            <div className="text-sm opacity-60">No images uploaded</div>
          )}
        </div>

        <UploadBox onUpload={doUpload} />
        <p className="text-xs opacity-70 mt-2">
          Accepted: png, jpg, jpeg, webp, gif (≤ 2MB). Served from{" "}
          <code>/uploads/products/…</code>
        </p>
      </div>
    </div>
  );
}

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
        className="file:mr-3 file:btn"
      />
      <input
        className="input"
        placeholder="Alt text (optional)"
        value={alt}
        onChange={(e) => setAlt(e.target.value)}
      />
      <button className="btn btn-primary" type="submit" disabled={!file}>
        Upload
      </button>
    </form>
  );
}
