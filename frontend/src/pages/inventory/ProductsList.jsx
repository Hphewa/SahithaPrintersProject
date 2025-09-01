import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getProducts, deleteProduct, API_BASE } from "../../services/api";

/** Convert whatever the backend stored into a browser-usable absolute URL */
function resolveImageUrl(product) {
  // accept images[0] (object/string) or a single image field
  const img = product?.images?.[0] ?? product?.image ?? null;

  // pick url/path/fileUrl, or use the value if it's already a string
  const raw =
    (img && (img.url || img.path || img.fileUrl)) ||
    (typeof img === "string" ? img : null);

  if (!raw) return null;

  // already absolute?
  if (/^https?:\/\//i.test(raw)) return raw;

  // make it absolute using your API base (http://localhost:5000)
  return `${API_BASE}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

export default function ProductsList() {
  const [data, setData] = useState({ items: [], page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [page, setPage] = useState(1);
  const navigate = useNavigate();

  const load = async (p = 1) => {
    try {
      setLoading(true);
      const res = await getProducts({ page: p, limit: 12 });

      // normalize a few possible backend shapes
      const items = res.items || res.data || [];
      const total = res.total ?? items.length;
      const pages =
        res.pages ?? Math.max(1, Math.ceil(total / (res.limit || 12)));

      setData({
        items,
        page: res.page ?? p,
        pages,
        total,
      });
      setErr("");
    } catch (e) {
      setErr(e?.response?.data?.message || e.message || "Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const onDelete = async (id, name) => {
    if (!window.confirm(`Delete product "${name}"? This cannot be undone.`)) return;
    try {
      await deleteProduct(id);
      load(page); // refresh
    } catch (e) {
      alert(e?.response?.data?.message || e.message || "Failed to delete");
    }
  };

  if (loading) return <div className="p-6">Loading…</div>;
  if (err) return <div className="p-6 text-red-600">{err}</div>;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Products</h1>
          <p className="text-sm opacity-70">Total: {data.total}</p>
        </div>
        <Link className="btn btn-primary" to="/inventory/products/new">
          + Add Product
        </Link>
      </div>

      {/* cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.items.map((p) => {
          const firstImg = resolveImageUrl(p);

          return (
            <div
              key={p._id}
              className="rounded-2xl shadow border bg-white overflow-hidden"
            >
              {firstImg ? (
                <img
                  src={firstImg}
                  alt={p.productName || "product"}
                  className="w-full h-40 object-cover"
                  onError={(e) => {
                    // fallback: hide the image and let the "No image" box appear
                    e.currentTarget.src = "";
                  }}
                />
              ) : (
                <div className="w-full h-40 bg-gray-100 grid place-items-center text-xs">
                  No image
                </div>
              )}

              <div className="p-4">
                <div className="font-semibold">{p.productName}</div>
                <p className="text-sm opacity-70 line-clamp-2">{p.description}</p>

                <div className="mt-4 flex gap-2">
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => navigate(`/inventory/products/${p._id}`)}
                  >
                    Edit
                  </button>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => onDelete(p._id, p.productName)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* pagination */}
      <div className="mt-8 flex items-center justify-center gap-2">
        <button
          className="btn"
          disabled={data.page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          Prev
        </button>
        <span className="text-sm">
          Page {data.page} / {data.pages}
        </span>
        <button
          className="btn"
          disabled={data.page >= data.pages}
          onClick={() => setPage((p) => Math.min(data.pages, p + 1))}
        >
          Next
        </button>
      </div>
    </div>
  );
}
