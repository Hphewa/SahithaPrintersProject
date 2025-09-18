import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchProductsForCustomer, API_BASE } from "../services/api";

function resolveImageUrl(productOrUrl) {
  let raw =
    typeof productOrUrl === "string"
      ? productOrUrl
      : productOrUrl?.imageUrl ??
        productOrUrl?.image ??
        productOrUrl?.images?.[0]?.url ??
        productOrUrl?.images?.[0] ??
        null;

  if (!raw) return null;
  const s = String(raw).replace(/\\/g, "/");
  if (/^https?:\/\//i.test(s)) return s;
  return `${API_BASE.replace(/\/$/, "")}/${s.replace(/^\//, "")}`;
}

export default function ProductsBrowse() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchProductsForCustomer();
        setItems(data || []);
        setErr("");
      } catch (e) {
        setErr(e?.message || "Failed to load products");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const toQuote = (id) =>
    navigate(`/customer/quotations/new?productId=${id}`);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">All Products</h1>
        <Link
          to="/"
          className="rounded-xl border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"
        >
          Back to Home
        </Link>
      </div>

      {loading && <div className="text-gray-600">Loading products…</div>}
      {err && <div className="text-red-500">{err}</div>}

      {!loading && !err && (
        <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => {
            const src = resolveImageUrl(p);
            return (
              <article
                key={p._id}
                className="group rounded-2xl border border-gray-200 overflow-hidden bg-white hover:shadow-md transition"
              >
                <div className="aspect-[4/3] bg-gray-100 overflow-hidden">
                  {src ? (
                    <img
                      src={encodeURI(src)}
                      alt={p.productName}
                      className="h-full w-full object-cover group-hover:scale-[1.02] transition"
                      loading="lazy"
                      crossOrigin="anonymous"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-gray-400">
                      No image
                    </div>
                  )}
                </div>

                <div className="p-4">
                  <h3 className="text-lg font-semibold text-gray-900 line-clamp-1">
                    {p.productName}
                  </h3>
                  <p className="mt-1 text-sm text-gray-600 line-clamp-2">
                    {p.description || "—"}
                  </p>

                  <div className="mt-4 flex items-center gap-3">
                    <Link
                      to={`/products/${p._id}`}
                      className="inline-flex items-center rounded-xl border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"
                    >
                      View details
                    </Link>

                    {/* NEW: same CTA as Home page */}
                    <button
                      onClick={() => toQuote(p._id)}
                      className="inline-flex items-center rounded-xl bg-gray-900 text-white px-3 py-2 text-sm hover:bg-gray-800"
                      title="Request a quote"
                    >
                      Get a Quote
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
