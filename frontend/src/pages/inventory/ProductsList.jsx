// frontend/src/pages/inventory/ProductsList.jsx
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getProducts, deleteProduct, API_BASE } from "../../services/api";

/* ===== Brand ===== */
const NAVY   = "#0B2A6B";
const CLOUD  = "#F3F5F8";
const WHITE  = "#FFFFFF";
const DANGER = "#DC2626";
const DANGER_TINT = "rgba(220,38,38,0.08)"; // soft red for hover

/** Convert whatever the backend stored into a browser-usable absolute URL */
function resolveImageUrl(product) {
  const img = product?.images?.[0] ?? product?.image ?? null;
  const raw =
    (img && (img.url || img.path || img.fileUrl)) ||
    (typeof img === "string" ? img : null);
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${API_BASE}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

/* ===== Icons ===== */
const IconPlus = (props) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" {...props}>
    <path strokeWidth="2" strokeLinecap="round" d="M12 5v14M5 12h14" />
  </svg>
);
const IconPencil = (props) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" {...props}>
    <path strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M4 20h4l10.5-10.5a2.5 2.5 0 00-3.536-3.536L4 16v4z" />
  </svg>
);
const IconTrash = (props) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" {...props}>
    <path strokeWidth="2" strokeLinecap="round" d="M19 7l-1 12a2 2 0 01-2 2H8a2 2 0 01-2-2L5 7M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2M4 7h16" />
  </svg>
);
const IconEye = (props) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" {...props}>
    <path strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
    <circle cx="12" cy="12" r="3" strokeWidth="2" />
  </svg>
);
const IconChevronLeft = (props) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" {...props}>
    <path strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
  </svg>
);
const IconChevronRight = (props) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" {...props}>
    <path strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
  </svg>
);

/* ===== Outline Buttons (brand) ===== */
function BtnPrimary({ children, className = "", ...props }) {
  // Outline Navy (header “Add Product” etc.)
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 px-4 h-10 rounded-lg border transition disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-offset-2 ${className}`}
      style={{ color: NAVY, borderColor: NAVY, background: WHITE }}
      onMouseEnter={(e) => (e.currentTarget.style.background = CLOUD)}
      onMouseLeave={(e) => (e.currentTarget.style.background = WHITE)}
    >
      {children}
    </button>
  );
}
function BtnGhost({ children, className = "", ...props }) {
  // Also outline Navy (used by pagination)
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 px-4 h-10 rounded-lg border transition focus:outline-none focus:ring-2 focus:ring-offset-2 ${className}`}
      style={{ color: NAVY, borderColor: NAVY, background: WHITE }}
      onMouseEnter={(e) => (e.currentTarget.style.background = CLOUD)}
      onMouseLeave={(e) => (e.currentTarget.style.background = WHITE)}
    >
      {children}
    </button>
  );
}
function BtnCard({ children, className = "", ...props }) {
  // Card action (View/Edit): outline Navy, full width, compact height
  return (
    <button
      {...props}
      className={`w-full inline-flex items-center justify-center gap-2 px-4 h-9 rounded-lg border transition disabled:opacity-60 focus:outline-none focus:ring-2 ${className}`}
      style={{ color: NAVY, borderColor: NAVY, background: WHITE }}
      onMouseEnter={(e) => (e.currentTarget.style.background = CLOUD)}
      onMouseLeave={(e) => (e.currentTarget.style.background = WHITE)}
    >
      {children}
    </button>
  );
}
function BtnCardDanger({ children, className = "", ...props }) {
  // Card action (Delete): outline Red, full width, compact height
  return (
    <button
      {...props}
      className={`w-full inline-flex items-center justify-center gap-2 px-4 h-9 rounded-lg border transition disabled:opacity-60 focus:outline-none focus:ring-2 ${className}`}
      style={{ color: DANGER, borderColor: DANGER, background: WHITE }}
      onMouseEnter={(e) => (e.currentTarget.style.background = DANGER_TINT)}
      onMouseLeave={(e) => (e.currentTarget.style.background = WHITE)}
    >
      {children}
    </button>
  );
}

/* ===== Confirm Modal ===== */
function ConfirmModal({ open, title, message, confirmText = "Confirm", cancelText = "Cancel", onConfirm, onCancel }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={onCancel} />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl bg-white shadow-lg border border-gray-200 overflow-hidden">
          <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${NAVY}, ${NAVY})` }} />
          <div className="p-5">
            <h3 className="text-lg font-semibold mb-1" style={{ color: NAVY }}>{title}</h3>
            <p className="text-sm text-gray-700">{message}</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                onClick={onCancel}
                className="h-10 rounded-lg border text-sm"
                style={{ color: NAVY, borderColor: NAVY, background: WHITE }}
                onMouseEnter={(e) => (e.currentTarget.style.background = CLOUD)}
                onMouseLeave={(e) => (e.currentTarget.style.background = WHITE)}
              >
                {cancelText}
              </button>
              <button
                onClick={onConfirm}
                className="h-10 rounded-lg border text-sm"
                style={{ color: DANGER, borderColor: DANGER, background: WHITE }}
                onMouseEnter={(e) => (e.currentTarget.style.background = DANGER_TINT)}
                onMouseLeave={(e) => (e.currentTarget.style.background = WHITE)}
              >
                {confirmText}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProductsList() {
  const [data, setData] = useState({ items: [], page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [page, setPage] = useState(1);
  const navigate = useNavigate();

  const [confirm, setConfirm] = useState({ open: false, id: null, name: "" });

  const load = async (p = 1) => {
    try {
      setLoading(true);
      const res = await getProducts({ page: p, limit: 12 });
      const items = res.items || res.data || [];
      const total = res.total ?? items.length;
      const pages = res.pages ?? Math.max(1, Math.ceil(total / (res.limit || 12)));
      setData({ items, page: res.page ?? p, pages, total });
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

  const openDelete = (id, name) => setConfirm({ open: true, id, name });
  const closeDelete = () => setConfirm({ open: false, id: null, name: "" });

  const doDelete = async () => {
    const { id } = confirm;
    try {
      await deleteProduct(id);
      closeDelete();
      const nextPage = data.items.length === 1 && data.page > 1 ? data.page - 1 : data.page;
      setPage(nextPage);
      load(nextPage);
    } catch (e) {
      alert(e?.response?.data?.message || e.message || "Failed to delete");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen" style={{ background: CLOUD }}>
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Products</h1>
              <p className="text-sm opacity-70">Loading…</p>
            </div>
            <div className="opacity-60">
              <BtnPrimary disabled>
                <IconPlus /> Add Product
              </BtnPrimary>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
                <div className="w-full h-44 bg-gray-100 animate-pulse" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-gray-100 rounded w-1/2 animate-pulse" />
                  <div className="h-3 bg-gray-100 rounded w-5/6 animate-pulse" />
                  <div className="h-8 bg-gray-100 rounded w-2/3 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (err) {
    return (
      <div className="min-h-screen" style={{ background: CLOUD }}>
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="text-red-600">{err}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: CLOUD }}>
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-sm" style={{ background: "#ECF3FF", color: NAVY }}>
              Products
            </span>
            <div>
              <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Catalog</h1>
              <p className="text-sm opacity-70">Total: {data.total}</p>
            </div>
          </div>

          <Link to="/inventory/products/new" aria-label="Add Product">
            <BtnPrimary>
              <IconPlus /> Add Product
            </BtnPrimary>
          </Link>
        </div>

        {/* Grid */}
        {data.items.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
            <p className="text-gray-600 mb-4">No products yet.</p>
            <Link to="/inventory/products/new">
              <BtnPrimary>
                <IconPlus /> Add your first product
              </BtnPrimary>
            </Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.items.map((p) => {
              const firstImg = resolveImageUrl(p);
              return (
                <div key={p._id} className="rounded-2xl shadow-sm border border-gray-200 bg-white overflow-hidden hover:shadow transition">
                  <div className="relative">
                    {firstImg ? (
                      <img
                        src={firstImg}
                        alt={p.productName || "product"}
                        className="w-full h-44 object-cover"
                        onError={(e) => { e.currentTarget.style.display = "none"; }}
                      />
                    ) : (
                      <div className="w-full h-44 bg-gray-100 grid place-items-center text-xs text-gray-500">No image</div>
                    )}
                    <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: `linear-gradient(90deg, ${NAVY}, ${NAVY})` }} />
                  </div>

                  <div className="p-4 flex flex-col gap-2">
                    <div className="font-semibold" style={{ color: NAVY }}>{p.productName}</div>

                    {/* Actions: View / Edit / Delete (all outlined) */}
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <BtnCard
                        onClick={() => navigate(`/inventory/products/${p._id}/view`)}
                        aria-label={`View ${p.productName}`}
                        title="View details"
                      >
                        <IconEye /> View
                      </BtnCard>

                      <BtnCard
                        onClick={() => navigate(`/inventory/products/${p._id}`)}
                        aria-label={`Edit ${p.productName}`}
                        title="Edit"
                      >
                        <IconPencil /> Edit
                      </BtnCard>

                      <BtnCardDanger
                        onClick={() => setConfirm({ open: true, id: p._id, name: p.productName })}
                        aria-label={`Delete ${p.productName}`}
                        title="Delete"
                      >
                        <IconTrash /> Delete
                      </BtnCardDanger>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {data.pages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-3">
            <BtnGhost
              disabled={data.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className={data.page <= 1 ? "opacity-60 cursor-not-allowed" : ""}
              aria-label="Previous page"
              title="Previous page"
            >
              <IconChevronLeft /> Prev
            </BtnGhost>

            <span className="text-sm">
              Page <span className="font-semibold" style={{ color: NAVY }}>{data.page}</span> / {data.pages}
            </span>

            <BtnGhost
              disabled={data.page >= data.pages}
              onClick={() => setPage((p) => Math.min(data.pages, p + 1))}
              className={data.page >= data.pages ? "opacity-60 cursor-not-allowed" : ""}
              aria-label="Next page"
              title="Next page"
            >
              Next <IconChevronRight />
            </BtnGhost>
          </div>
        )}
      </div>

      {/* Delete confirm modal */}
      <ConfirmModal
        open={confirm.open}
        title="Delete product"
        message={`Are you sure you want to delete "${confirm.name}"? This cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={doDelete}
        onCancel={closeDelete}
      />
    </div>
  );
}
