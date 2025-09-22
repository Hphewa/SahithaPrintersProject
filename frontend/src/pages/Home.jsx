// frontend/src/pages/Home.jsx
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchProductsForCustomer, API_BASE } from "../services/api";
import { useAuth } from "../context/AuthContext";
import Footer from "../components/Footer";

// Theme
const NAVY = "#0B2A6B";
const GREY = "#C4C4C4";
const HERO_BG = "#F3F5F8";   // requested hero background

// Icons (stroke inherits currentColor)
const IconTruck = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p} aria-hidden="true">
    <path strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
      d="M3 7h10v7H3zM13 10h4l3 3v1h-7V10zM5 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 .001-3.999A2 2 0 0 0 15 20Z" />
  </svg>
);
const IconBadge = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p} aria-hidden="true">
    <path strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
      d="M12 3l2.3 4.7L20 8.4l-4 3.9.9 5.6-4.9-2.6L7.1 18l.9-5.7L4 8.4l5.7-.7L12 3z"/>
  </svg>
);
const IconClock = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p} aria-hidden="true">
    <path strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
      d="M12 6v6l4 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"/>
  </svg>
);
const IconLeaf = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p} aria-hidden="true">
    <path strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
      d="M5 19c5 0 12-4 12-12 0 0-8-1-12 8-1.5 3-1 4-1 4Z"/>
  </svg>
);
const IconChevronLeft = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p} aria-hidden="true">
    <path strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
  </svg>
);
const IconChevronRight = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p} aria-hidden="true">
    <path strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
  </svg>
);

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

export default function Home() {
  const { user } = useAuth();
  const [allItems, setAllItems] = useState([]);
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
        setAllItems(data || []);
        setErr("");
      } catch (e) {
        setErr(e.message || "Failed to load products");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const toQuote = (id) => navigate(`/customer/quotations/new?productId=${id}`);

  // Carousel
  const sliderRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  useEffect(() => {
    const el = sliderRef.current;
    function update() {
      if (!el) return;
      setCanPrev(el.scrollLeft > 0);
      setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    }
    update();
    el?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => { el?.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, [allItems]);
  const scrollByAmount = (dir) => {
    const el = sliderRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.round(el.clientWidth * 0.9), behavior: "smooth" });
  };

  /* ✨ UPDATED: About text condensed to 8–10 lines using your document’s key points
     + explicitly states FREE island-wide delivery. */
  const aboutText =
    "Sahitha Printers is a small, sole-proprietorship in Pannipitiya, established in 1967 by Mr. B. L. L. Hemantha. "
    + "For over five decades we’ve delivered customized printing for local businesses and schools. "
    + "Our services include labels, leaflets, business cards, bill books, calendars and other tailored items. "
    + "A 12-member team-designers, machine operators, general workers, a delivery person, an inventory manager and an order manager-handles every job. "
    + "Many processes are still manual: orders, pricing and records are managed by phone, handwritten notes and face-to-face interactions. "
    + "Because there’s no official website yet, most customers visit the shop to get quotes, place orders or view samples. "
    + "To improve speed and accuracy, we’re moving to a digital business management system that expands reach and organizes operations. "
    + "We value clear communication, consistent quality and on-time service. "
    + "And yes-We offer FREE island-wide delivery.";

  return (
    <>
      {/* local CSS for icon animations */}
      <style>{`
        @keyframes spin-slow { to { transform: rotate(360deg); } }
        .anim-spin-slow { animation: spin-slow 8s linear infinite; will-change: transform; }

        @keyframes bell-swing {
          0% { transform: rotate(0deg); }
          15% { transform: rotate(12deg); }
          30% { transform: rotate(-12deg); }
          45% { transform: rotate(8deg); }
          60% { transform: rotate(-8deg); }
          75% { transform: rotate(4deg); }
          100% { transform: rotate(0deg); }
        }
        .anim-bell { transform-origin: top center; animation: bell-swing 2.2s ease-in-out infinite; will-change: transform; }

        @keyframes drive {
          0% { transform: translateX(0); }
          50% { transform: translateX(6px); }
          100% { transform: translateX(0); }
        }
        .anim-drive { animation: drive 2.4s ease-in-out infinite; will-change: transform; }

        @keyframes leaf-wiggle {
          0% { transform: rotate(0deg); }
          25% { transform: rotate(8deg); }
          50% { transform: rotate(-6deg); }
          75% { transform: rotate(6deg); }
          100% { transform: rotate(0deg); }
        }
        .anim-leaf { transform-origin: 20% 80%; animation: leaf-wiggle 3s ease-in-out infinite; will-change: transform; }
      `}</style>

      {/* HERO (plain #F3F5F8, no dots) */}
      <section className="relative" style={{ backgroundColor: HERO_BG }}>
        <div className="max-w-6xl mx-auto px-4 py-12 md:py-16 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <h1
              className="text-3xl md:text-4xl font-extrabold tracking-tight"
              style={{ color: NAVY }}
            >
              Welcome to Sahitha Printers
            </h1>
            <p className="mt-3 opacity-80" style={{ color: NAVY }}>
              Offset printing, finishing and deliveries-done right. Sign in to request a
              quotation or browse our most popular products.
            </p>

            {/* equal-size buttons */}
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                className="btn border-none text-white min-w-[160px] justify-center"
                style={{ background: NAVY }}
                to="/products"
              >
                Browse Products
              </Link>

              {isCustomer ? (
                <>
                  <Link
                    className="btn bg-white hover:bg-gray-50 min-w-[160px] justify-center"
                    style={{ borderColor: GREY, color: NAVY, borderWidth: 1 }}
                    to="/customer/quotations"
                  >
                    My Quotations
                  </Link>
                  <Link
                    className="btn bg-white hover:bg-gray-50 min-w-[160px] justify-center"
                    style={{ borderColor: GREY, color: NAVY, borderWidth: 1 }}
                    to="/customer/orders"
                  >
                    My Orders
                  </Link>
                </>
              ) : (
                <Link
                  className="btn text-white border-none min-w-[160px] justify-center"
                  style={{ background: NAVY }}
                  to="/login"
                >
                  Get a Quote
                </Link>
              )}
            </div>
          </div>

          <div className="relative">
            <div
              className="rounded-2xl overflow-hidden shadow-sm bg-white"
              style={{ border: `1px solid ${GREY}` }}
            >
              <img
                src="/printing.gif"
                alt="Printing in action"
                className="w-full h-[320px] object-cover"
                loading="eager"
                decoding="async"
              />
            </div>
            <div
              className="absolute -z-10 -inset-3 rounded-3xl blur-xl"
              style={{ background: `${NAVY}0D` }}
            />
          </div>
        </div>
      </section>

      {/* FEATURE STRIP — white cards with animated icons */}
      <section className="bg-white">
        <div className="max-w-6xl mx-auto px-4 py-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-white ring-1 ring-slate-200 shadow-sm">
            <IconBadge className="h-6 w-6 anim-spin-slow" style={{ color: NAVY }} />
            <div>
              <p className="text-sm font-semibold" style={{ color: NAVY }}>Premium Quality</p>
              <p className="text-xs opacity-80" style={{ color: NAVY }}>Offset &amp; digital</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-4 rounded-2xl bg-white ring-1 ring-slate-200 shadow-sm">
            <IconClock className="h-6 w-6 anim-bell" style={{ color: NAVY }} />
            <div>
              <p className="text-sm font-semibold" style={{ color: NAVY }}>Fast Turnaround</p>
              <p className="text-xs opacity-80" style={{ color: NAVY }}>On-time delivery</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-4 rounded-2xl bg-white ring-1 ring-slate-200 shadow-sm">
            <IconTruck className="h-6 w-6 anim-drive" style={{ color: NAVY }} />
            <div>
              <p className="text-sm font-semibold" style={{ color: NAVY }}>Island-wide Delivery</p>
              <p className="text-xs opacity-80" style={{ color: NAVY }}>Track your orders</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-4 rounded-2xl bg-white ring-1 ring-slate-200 shadow-sm">
            <IconLeaf className="h-6 w-6 anim-leaf" style={{ color: NAVY }} />
            <div>
              <p className="text-sm font-semibold" style={{ color: NAVY }}>Eco Friendly</p>
              <p className="text-xs opacity-80" style={{ color: NAVY }}>Responsible materials</p>
            </div>
          </div>
        </div>
      </section>

      {/* PRODUCTS — CAROUSEL (fixed: show name under image, 360px cards) */}
      <section className="bg-white">
        <div className="max-w-6xl mx-auto px-4 py-10">
          <header className="mb-6">
            <h2 className="text-2xl font-bold" style={{ color: NAVY }}>Our Products</h2>
            <p className="text-sm opacity-80" style={{ color: NAVY }}>
              Swipe or use the arrows to browse. Click any card for details.
            </p>
          </header>

          {loading && <div style={{ color: NAVY }}>Loading products…</div>}
          {err && <div style={{ color: NAVY }}>{err}</div>}

          {!loading && !err && allItems.length > 0 && (
            <div className="relative">
              <button
                onClick={() => scrollByAmount(-1)}
                disabled={!canPrev}
                className="absolute -left-4 top-1/2 -translate-y-1/2 z-10 rounded-full shadow p-2 disabled:opacity-40"
                style={{ background: "#fff", border: `1px solid ${GREY}` }}
                aria-label="Previous"
              >
                <IconChevronLeft className="h-5 w-5" style={{ color: NAVY }} />
              </button>

              <div
                ref={sliderRef}
                className="flex gap-5 overflow-x-auto scroll-smooth py-2 snap-x snap-mandatory"
                style={{ scrollbarWidth: "none" }}
              >
                {allItems.map((p) => {
                  const src = resolveImageUrl(p);
                  return (
                    <div
                      key={p._id}
                      className="snap-start shrink-0 w-[360px]" /* fixed 360px */
                    >
                      <article className="rounded-2xl overflow-hidden bg-white ring-1 ring-slate-200 shadow-sm">
                        <div className="w-full h-[220px] bg-white overflow-hidden">
                          {src ? (
                            <img
                              src={encodeURI(src)}
                              alt={p.productName}
                              className="h-full w-full object-cover"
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

                        {/* Name under image (black) + equal buttons */}
                        <div className="p-4">
                          <h3 className="text-sm font-semibold mb-3 line-clamp-1" style={{ color: "#000" }}>
                            {p.productName}
                          </h3>
                          <div className="grid grid-cols-2 gap-3">
                            <Link
                              to={`/products/${p._id}`}
                              className="inline-flex items-center justify-center rounded-xl px-3 py-2 text-sm bg-white hover:bg-gray-50 w-full"
                              style={{ border: `1px solid ${GREY}`, color: NAVY }}
                            >
                              View details
                            </Link>
                            <button
                              onClick={() => toQuote(p._id)}
                              className="inline-flex items-center justify-center rounded-xl px-3 py-2 text-sm text-white w-full"
                              style={{ background: NAVY }}
                              title="Request a quote"
                            >
                              Get a Quote
                            </button>
                          </div>
                        </div>
                      </article>
                    </div>
                  );
                })}
              </div>

              <button
                onClick={() => scrollByAmount(1)}
                disabled={!canNext}
                className="absolute -right-4 top-1/2 -translate-y-1/2 z-10 rounded-full shadow p-2 disabled:opacity-40"
                style={{ background: "#fff", border: `1px solid ${GREY}` }}
                aria-label="Next"
              >
                <IconChevronRight className="h-5 w-5" style={{ color: NAVY }} />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ABOUT — hero bg, justify text, 12-line clamp, slightly smaller image */}
      <section style={{ background: HERO_BG }}>
        <div className="max-w-6xl mx-auto px-4 py-12">
          <div className="grid md:grid-cols-2 gap-8 items-center">
            <div>
              <h3 className="text-xl font-bold" style={{ color: NAVY }}>
                About our shop
              </h3>
              <p
                className="mt-3 text-slate-700 line-clamp-12"
                style={{ textAlign: "justify" }}
              >
                {aboutText}
              </p>
              <div className="mt-4">
                <Link
                  to="/about"
                  className="inline-flex items-center rounded-xl px-4 py-2 text-sm bg-white hover:bg-gray-50"
                  style={{ border: `1px solid ${NAVY}`, color: NAVY }}
                >
                  Discover More
                </Link>
              </div>
            </div>

            {/* Image only, no card/border; smaller height */}
            <div className="rounded-2xl overflow-hidden shadow-sm">
              <img
                src="/shopim3.jpg"
                alt="Sahitha Printers storefront"
                className="w-full max-h-[295px] object-contain"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
