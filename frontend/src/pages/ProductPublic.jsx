import { useEffect, useMemo, useRef, useState } from "react";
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

  // carousel state
  const [idx, setIdx] = useState(0);
  const containerRef = useRef(null);
  const touchStart = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetchProductForCustomer(id);
        const d = res?.data || res;

        const images = (d.images || [])
          .map((im) => ({ ...im, url: toAbs(im.url) }))
          .filter((im) => !!im.url);

        setItem({ ...d, images });
        setIdx(0); // reset when product changes
        setErr("");
      } catch (e) {
        setErr(e.message || "Failed to load product");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const imgs = useMemo(() => item?.images || [], [item]);

  const clampIdx = (i) =>
    imgs.length ? ((i % imgs.length) + imgs.length) % imgs.length : 0;

  const next = () => setIdx((i) => clampIdx(i + 1));
  const prev = () => setIdx((i) => clampIdx(i - 1));
  const go = (i) => setIdx(clampIdx(i));

  // Keyboard arrows
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [imgs.length]);

  // Touch swipe
  const onTouchStart = (e) => {
    touchStart.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e) => {
    if (touchStart.current == null) return;
    const diff = e.changedTouches[0].clientX - touchStart.current;
    touchStart.current = null;
    const THRESH = 50;
    if (diff > THRESH) prev();
    else if (diff < -THRESH) next();
  };

  const toQuote = () => navigate(`/customer/quotations/new?productId=${id}`);

  if (loading) return <div className="max-w-5xl mx-auto px-4 py-10">Loading…</div>;
  if (err) return <div className="max-w-5xl mx-auto px-4 py-10 text-red-500">{err}</div>;
  if (!item) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="grid gap-6 grid-cols-1 md:grid-cols-2">
        {/* LEFT: Carousel */}
        <div className="rounded-2xl border border-gray-200 overflow-hidden bg-white">
          <div
            ref={containerRef}
            className="relative w-full h-[360px] bg-gray-100"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            {/* Slides (single visible, fade/translate) */}
            {imgs.length ? (
              imgs.map((im, i) => (
                <img
                  key={i}
                  src={im.url}
                  alt={im.alt || item.productName || ""}
                  className={`absolute inset-0 w-full h-full object-cover transition-all duration-300 ${
                    i === idx ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-2"
                  }`}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ))
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-400">
                No image
              </div>
            )}

            {/* Prev / Next */}
            {imgs.length > 1 && (
              <>
                <button
                  onClick={prev}
                  className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/80 hover:bg-white shadow p-2"
                  aria-label="Previous image"
                >
                  ‹
                </button>
                <button
                  onClick={next}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/80 hover:bg-white shadow p-2"
                  aria-label="Next image"
                >
                  ›
                </button>
              </>
            )}

            {/* Dots */}
            {imgs.length > 1 && (
              <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2">
                {imgs.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => go(i)}
                    className={`h-2.5 w-2.5 rounded-full border border-white/70 ${
                      i === idx ? "bg-white" : "bg-black/30"
                    }`}
                    aria-label={`Go to image ${i + 1}`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Thumbnails */}
          {imgs.length > 1 && (
            <div className="grid grid-cols-4 gap-2 p-3">
              {imgs.slice(0, 8).map((im, i) => (
                <button
                  key={i}
                  onClick={() => go(i)}
                  className={`relative rounded-lg overflow-hidden border ${
                    i === idx ? "border-gray-900" : "border-gray-200"
                  }`}
                  title={im.alt || ""}
                >
                  <img
                    src={im.url}
                    alt={im.alt || ""}
                    className="h-20 w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT: Details */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{item.productName}</h1>
          <p className="mt-2 text-gray-700 whitespace-pre-line">
            {item.description || "—"}
          </p>

          <div className="mt-6 flex gap-3">
            <button
              onClick={() => navigate(-1)}
              className="rounded-xl border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50"
            >
              Back
            </button>
            <button
              onClick={toQuote}
              className="rounded-xl bg-gray-900 text-white px-4 py-2 text-sm hover:bg-gray-800"
            >
              Get a Quote
            </button>
            <Link
              to="/"
              className="rounded-xl border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50"
            >
              Browse more
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
