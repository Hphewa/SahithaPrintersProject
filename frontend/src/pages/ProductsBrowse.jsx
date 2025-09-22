import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchProductsForCustomer, API_BASE } from "../services/api";

const NAVY = "#0B2A6B";
const BG = "#F3F5F8";
const WHITE = "#FFFFFF";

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
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      <div className="max-w-6xl mx-auto px-4 py-10">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>
            All Products
          </h1>
          <Link
            to="/"
            className="rounded-xl px-3 py-2 text-sm transition"
            style={{
              backgroundColor: WHITE,
              border: `1px solid ${NAVY}`,
              color: NAVY,
            }}
          >
            Back to Home
          </Link>
        </div>

        {loading && (
          <div className="text-sm" style={{ color: NAVY }}>
            Loading products…
          </div>
        )}
        {err && (
          <div className="text-sm" style={{ color: "#F25C54" }}>
            {err}
          </div>
        )}

        {!loading && !err && (
          <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => {
              const src = resolveImageUrl(p);
              return (
                <article
                  key={p._id}
                  className="group rounded-2xl overflow-hidden transition"
                  style={{
                    backgroundColor: WHITE,
                    border: `1px solid ${NAVY}20`,
                  }}
                >
                  <div className="aspect-[4/3] overflow-hidden" style={{ backgroundColor: BG }}>
                    {src ? (
                      <img
                        src={encodeURI(src)}
                        alt={p.productName}
                        className="h-full w-full object-cover group-hover:scale-[1.02] transition"
                        loading="lazy"
                        crossOrigin="anonymous"
                      />
                    ) : (
                      <div
                        className="h-full w-full flex items-center justify-center"
                        style={{ color: NAVY }}
                      >
                        No image
                      </div>
                    )}
                  </div>

                  <div className="p-4">
                    <h3
                      className="text-lg font-semibold line-clamp-1"
                      style={{ color: NAVY }}
                    >
                      {p.productName}
                    </h3>
                    <p
                      className="mt-1 text-sm line-clamp-2"
                      style={{ color: NAVY }}
                    >
                      {p.description || "—"}
                    </p>

                    <div className="mt-4 flex items-center gap-3">
                      <Link
                        to={`/products/${p._id}`}
                        className="inline-flex items-center rounded-xl px-3 py-2 text-sm transition"
                        style={{
                          backgroundColor: WHITE,
                          border: `1px solid ${NAVY}`,
                          color: NAVY,
                        }}
                      >
                        View details
                      </Link>

                      <button
                        onClick={() => toQuote(p._id)}
                        className="inline-flex items-center rounded-xl px-3 py-2 text-sm transition"
                        style={{
                          backgroundColor: NAVY,
                          color: WHITE,
                          border: `1px solid ${NAVY}`,
                        }}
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
      
    </div>
    
  );
  
}
