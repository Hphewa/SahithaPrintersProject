import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { fetchProductForCustomer, API_BASE } from "../services/api";

const NAVY = "#0B2A6B";
const BG = "#F3F5F8";
const WHITE = "#FFFFFF";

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

  if (loading)
    return (
      <div className="max-w-5xl mx-auto px-4 py-10" style={{ color: NAVY }}>
        Loading…
      </div>
    );
  if (err)
    return (
      <div className="max-w-5xl mx-auto px-4 py-10" style={{ color: NAVY }}>
        {err}
      </div>
    );
  if (!item) return null;

  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="grid gap-6 grid-cols-1 md:grid-cols-2">
          {/* LEFT: Carousel */}
          <div
            className="rounded-2xl overflow-hidden"
            style={{ backgroundColor: WHITE, border: `1px solid ${NAVY}20` }}
          >
            <div
              ref={containerRef}
              className="relative w-full h-[360px]"
              style={{ backgroundColor: BG }}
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
                <div
                  className="w-full h-full flex items-center justify-center"
                  style={{ color: NAVY }}
                >
                  No image
                </div>
              )}

              {/* Prev / Next */}
              {imgs.length > 1 && (
                <>
                  <button
                    onClick={prev}
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full p-2"
                    aria-label="Previous image"
                    style={{
                      backgroundColor: `${WHITE}CC`,
                      border: `1px solid ${NAVY}33`,
                      color: NAVY,
                    }}
                  >
                    ‹
                  </button>
                  <button
                    onClick={next}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2"
                    aria-label="Next image"
                    style={{
                      backgroundColor: `${WHITE}CC`,
                      border: `1px solid ${NAVY}33`,
                      color: NAVY,
                    }}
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
                      className="h-2.5 w-2.5 rounded-full"
                      aria-label={`Go to image ${i + 1}`}
                      style={{
                        border: `1px solid ${WHITE}B3`,
                        backgroundColor: i === idx ? WHITE : `${NAVY}33`,
                      }}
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
                    className="relative rounded-lg overflow-hidden"
                    title={im.alt || ""}
                    style={{
                      border: `1px solid ${i === idx ? NAVY : `${NAVY}20`}`,
                    }}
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
            <h1 className="text-2xl font-bold" style={{ color: NAVY }}>
              {item.productName}
            </h1>
            <p className="mt-2 whitespace-pre-line" style={{ color: NAVY }}>
              {item.description || "—"}
            </p>

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => navigate(-1)}
                className="rounded-xl px-4 py-2 text-sm transition"
                style={{
                  backgroundColor: WHITE,
                  border: `1px solid ${NAVY}`,
                  color: NAVY,
                }}
              >
                Back
              </button>
              <button
                onClick={toQuote}
                className="rounded-xl px-4 py-2 text-sm transition"
                style={{
                  backgroundColor: NAVY,
                  color: WHITE,
                  border: `1px solid ${NAVY}`,
                }}
              >
                Get a Quote
              </button>
              <Link
                to="/"
                className="rounded-xl px-4 py-2 text-sm transition"
                style={{
                  backgroundColor: WHITE,
                  border: `1px solid ${NAVY}`,
                  color: NAVY,
                }}
              >
                Browse more
              </Link>
            </div>
          </div>
        </div>
      </div>
      
    </div>
  );
}
