import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { fetchProductForCustomer, API_BASE } from "../services/api";

function toAbs(url) {
  if (!url) return url;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE}${url.startsWith("/") ? url : `/${url}`}`;
}

export default function ProductPublic() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetchProductForCustomer(id);
        // backend returns { data: {...} }
        const d = res?.data || res;
        // ensure absolute URLs
        const images = (d.images || []).map(im => ({ ...im, url: toAbs(im.url) }));
        setItem({ ...d, images });
        setErr("");
      } catch (e) {
        setErr(e.message || "Failed to load product");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const toQuote = () => navigate(`/customer/quotations/new?productId=${id}`);

  if (loading) return <div className="max-w-5xl mx-auto px-4 py-10">Loading…</div>;
  if (err) return <div className="max-w-5xl mx-auto px-4 py-10 text-red-500">{err}</div>;
  if (!item) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="grid gap-6 grid-cols-1 md:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 overflow-hidden bg-white">
          {item.images?.length ? (
            <img
              src={item.images[0].url}
              alt={item.images[0].alt || item.productName}
              className="w-full h-[360px] object-cover"
              onError={(e) => { e.currentTarget.style.display = "none"; }}
            />
          ) : (
            <div className="w-full h-[360px] bg-gray-100 flex items-center justify-center text-gray-400">
              No image
            </div>
          )}
          {item.images?.length > 1 && (
            <div className="grid grid-cols-4 gap-2 p-3">
              {item.images.slice(1, 9).map((im, i) => (
                <img
                  key={i}
                  src={im.url}
                  alt={im.alt || ""}
                  className="h-20 w-full object-cover rounded-lg border border-gray-200"
                  onError={(e) => { e.currentTarget.style.display = "none"; }}
                />
              ))}
            </div>
          )}
        </div>

        <div>
          <h1 className="text-2xl font-bold text-gray-900">{item.productName}</h1>
          <p className="mt-2 text-gray-700 whitespace-pre-line">{item.description || "—"}</p>

          <div className="mt-6 flex gap-3">
            <button onClick={() => navigate(-1)} className="rounded-xl border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50">
              Back
            </button>
            <button onClick={toQuote} className="rounded-xl bg-gray-900 text-white px-4 py-2 text-sm hover:bg-gray-800">
              Get a Quote
            </button>
            <Link to="/" className="rounded-xl border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50">
              Browse more
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
