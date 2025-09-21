// frontend/src/pages/inventory/ProductView.jsx
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getProduct, API_BASE } from "../../services/api";

const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const WHITE = "#FFFFFF";

function toAbs(url) {
  if (!url) return url;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE}${url.startsWith("/") ? url : `/${url}`}`;
}

function Section({ title, children }) {
  return (
    <div className="rounded-2xl shadow-sm border border-gray-200 overflow-hidden bg-white">
      <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${NAVY}, ${NAVY})` }} />
      <div className="p-4 md:p-5">
        {title && <h2 className="font-semibold text-gray-800 mb-3">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

function Badge({ children }) {
  return (
    <span className="px-2 py-1 text-xs rounded-full border" style={{ color: NAVY, borderColor: NAVY, background: WHITE }}>
      {children}
    </span>
  );
}

export default function ProductView() {
  const { id } = useParams();
  const nav = useNavigate();

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [data, setData] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const res = await getProduct(id);
        setData(res);
        setErr("");
      } catch (e) {
        setErr(e?.response?.data?.message || e.message || "Failed to load product");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (err) return <div className="p-6 text-red-600">{err}</div>;
  if (!data) return null;

  const { product, papers = [], sizes = [], images = [] } = data;

  return (
    <div className="min-h-screen" style={{ background: CLOUD }}>
      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-sm" style={{ background: "#ECF3FF", color: NAVY }}>
              Product Details
            </span>
            <div className="space-y-0.5">
              <h1 className="text-2xl font-bold" style={{ color: NAVY }}>{product.productName}</h1>
              <p className="text-sm text-gray-600">ID: {product._id}</p>
            </div>
          </div>

          <div className="flex gap-2">
            <Link to="/inventory/products" className="px-4 h-10 rounded-lg border inline-flex items-center justify-center"
                  style={{ color: NAVY, borderColor: NAVY, background: WHITE }}>
              Back to list
            </Link>
            <button
              className="px-4 h-10 rounded-lg text-white inline-flex items-center justify-center"
              style={{ background: NAVY }}
              onClick={() => nav(`/inventory/products/${product._id}`)}
            >
              Edit
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-6">
            <Section title="Overview">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-gray-500 mb-1">Quantity</div>
                  <div className="font-semibold" style={{ color: NAVY }}>{product.qty}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 mb-1">Start By Quantity</div>
                  <div className="font-semibold" style={{ color: NAVY }}>{product.startByQuantity ?? 0}</div>
                </div>
                <div className="md:col-span-2">
                  <div className="text-xs text-gray-500 mb-1">Description</div>
                  <div className="text-gray-700">{product.description || "—"}</div>
                </div>
              </div>
            </Section>

            <Section title="Paper / Board Options">
              {papers.length === 0 ? (
                <div className="text-sm text-gray-500">No paper options</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-gray-500">
                        <th className="pb-2">Type</th>
                        <th className="pb-2">Price (LKR)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {papers.map((p, i) => (
                        <tr key={i} className="border-t">
                          <td className="py-2">{p.paperType}</td>
                          <td className="py-2">{(Number(p.paperPrice) || 0).toLocaleString("en-LK")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>

            <Section title="Sizes">
              {sizes.length === 0 ? (
                <div className="text-sm text-gray-500">No sizes</div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {sizes.map((s, i) => (
                    <Badge key={i}>{s.size || s}</Badge>
                  ))}
                </div>
              )}
            </Section>
          </div>

          {/* Images */}
          <aside className="lg:col-span-1">
            <Section title="Images">
              {images.length === 0 ? (
                <div className="text-sm text-gray-500">No images uploaded</div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-3">
                  {images.map((im, i) => (
                    <img
                      key={(im._id || im.url) + i}
                      src={toAbs(im.url)}
                      alt={im.alt || ""}
                      className="w-full h-32 object-cover rounded-lg border"
                    />
                  ))}
                </div>
              )}
            </Section>

            <Section title="Costs (LKR)">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-gray-600">Artwork</span><span>{(product.artworkCost||0).toLocaleString("en-LK")}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Machine</span><span>{(product.machineCost||0).toLocaleString("en-LK")}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Plate</span><span>{(product.plateCost||0).toLocaleString("en-LK")}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Additional</span><span>{(product.additionalCost||0).toLocaleString("en-LK")}</span></div>
              </div>
            </Section>
          </aside>
        </div>
      </div>
    </div>
  );
}
