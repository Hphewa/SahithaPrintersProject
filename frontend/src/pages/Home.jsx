import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchProductsForCustomer, API_BASE } from "../services/api";
import { useAuth } from "../context/AuthContext"; // ← NEW

function resolveImageUrl(productOrUrl) {
  // accept { imageUrl }, { image }, { images:[{url}|string] }, or a raw string
  let raw =
    typeof productOrUrl === "string"
      ? productOrUrl
      : productOrUrl?.imageUrl ??
        productOrUrl?.image ??
        productOrUrl?.images?.[0]?.url ??
        productOrUrl?.images?.[0] ??
        null;

  if (!raw) return null;

  // normalize slashes (Windows paths)
  const s = String(raw).replace(/\\/g, "/");

  // already absolute?
  if (/^https?:\/\//i.test(s)) return s;

  // make absolute using API_BASE (e.g., http://localhost:5000)
  return `${API_BASE.replace(/\/$/, "")}/${s.replace(/^\//, "")}`;
}

export default function Home() {
  const { user } = useAuth(); // ← NEW
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const navigate = useNavigate();

  const isCustomer =
    !!user &&
    (String(user.primary).toLowerCase() === "customer" ||
      (user.roles || []).some((r) => String(r).toLowerCase() === "customer"));

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchProductsForCustomer();
        setItems(data || []);
        setErr("");
      } catch (e) {
        setErr(e.message || "Failed to load products");
      } finally {
        setLoading(false);
      }
    })();
  }, []);


  const toQuote = (id) => {
    // If not logged in, ProtectedRoute will redirect to /login and come back.
    navigate(`/customer/quotations/new?productId=${id}`);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">
          Welcome to Sahitha Printers
        </h1>
        <p className="mt-2 text-gray-600">
          Explore our products. Sign in as a customer to request a quotation.
        </p>

        {/* Quick actions for logged-in customers */}
        {isCustomer && (
          <div className="mt-4 flex gap-3">
            <Link
              to="/customer/quotations"
              className="inline-flex items-center rounded-xl border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"
            >
              My Quotations
            </Link>
            <Link
              to="/customer/orders"
              className="inline-flex items-center rounded-xl border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"
            >
              My Orders
            </Link>
          </div>
        )}
      </header>

      {loading && <div className="text-gray-600">Loading products…</div>}
      {err && <div className="text-red-500">{err}</div>}

       {!loading && !err && (
        <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => {
            const src = resolveImageUrl(p); // ← use the helper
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
