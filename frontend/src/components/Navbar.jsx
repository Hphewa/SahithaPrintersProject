// src/components/Navbar.jsx
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { pathForRole } from "../app/redirectByRole";
import { fetchProductsForCustomer, fetchMyDisplayName } from "../services/api";
import { useEffect, useRef, useState } from "react";

// Brand palette
const NAVY = "#0B2A6B";
const GREY = "#C4C4C4";

// Real contact numbers
const LAND_PHONE_LABEL = "011 284 1251";
const LAND_PHONE_TEL = "tel:+94112841251";

// Icons
const IconPhone = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <path
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M2.5 4.5c0-.6.5-1.1 1.1-1.1h3a1.1 1.1 0 0 1 1 .8l1 3a1.1 1.1 0 0 1-.3 1.2L7.9 10a13 13 0 0 0 6.1 6.1l1.5-1.4c.3-.3.8-.4 1.2-.3l3 1a1.1 1.1 0 0 1 .8 1v3c0 .6-.5 1.1-1.1 1.1A17.5 17.5 0 0 1 2.5 4.5Z"
    />
  </svg>
);
const IconUser = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p}>
    <path
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M16 19a4 4 0 0 0-8 0M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"
    />
  </svg>
);
const IconGauge = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p}>
    <path
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 13l4-4M6 20a9 9 0 1 1 12 0M8 17h8"
    />
  </svg>
);
const IconLogout = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p}>
    <path
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M15 7l5 5-5 5M10 12h10M15 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"
    />
  </svg>
);
const IconLogin = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p}>
    <path
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M9 7l-5 5 5 5M4 12h10M9 3h9a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9"
    />
  </svg>
);
const IconSearch = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p}>
    <path strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.3-4.3" />
    <circle cx="11" cy="11" r="7" strokeWidth="1.8" />
  </svg>
);

// role helper
function hasRole(user, role) {
  const primary = (user?.primary || "").toLowerCase();
  const others = (user?.roles || []).map((r) => String(r).toLowerCase());
  return primary === role || others.includes(role);
}

// Fallback first-name extractor (used only if API name is missing)
function firstNameFromEmailish(u) {
  const raw =
    u?.firstName ||
    u?.firstname ||
    u?.given_name ||
    u?.name ||
    u?.fullName ||
    u?.username ||
    u?.email ||
    "";
  let s = String(raw).trim();
  if (s.includes("@")) s = s.split("@")[0];
  s = s.replace(/[_\.]+/g, " ");
  const first = (s.split(/\s+/)[0] || "there").slice(0, 20);
  return first.charAt(0).toUpperCase() + first.slice(1);
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const goDashboard = () => {
    const p = pathForRole(user?.primary, user?.roles);
    navigate(p);
  };

  const isCustomer = hasRole(user, "customer");
  const isGuest = !user;
  const showPublicLinks = isGuest || isCustomer; // Products/About/Need Help? + search

  // product search (guests & customers)
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  // greeting name
  const [displayName, setDisplayName] = useState("");

  useEffect(() => {
    if (!showPublicLinks) return;
    let mounted = true;
    (async () => {
      try {
        const data = await fetchProductsForCustomer();
        if (mounted) setProducts(Array.isArray(data) ? data : []);
      } catch {}
    })();
    return () => {
      mounted = false;
    };
  }, [showPublicLinks]);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!user?.person_id) {
        setDisplayName("");
        return;
      }
      const name = await fetchMyDisplayName();
      if (!alive) return;
      const trimmed = (name || "").trim();
      setDisplayName(trimmed || firstNameFromEmailish(user));
    })();
    return () => {
      alive = false;
    };
  }, [user]);

  const suggestions =
    q.trim().length === 0
      ? []
      : products
          .filter((p) =>
            String(p.productName || "")
              .toLowerCase()
              .includes(q.trim().toLowerCase())
          )
          .slice(0, 8);

  useEffect(() => {
    const onDocClick = (e) => {
      if (!boxRef.current) return;
      if (!boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const goToProduct = (id) => {
    if (!id) return;
    setOpen(false);
    setQ("");
    navigate(`/products/${id}`);
  };

  return (
    <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur border-b" style={{ borderColor: GREY }}>
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-3">
        {/* Left: logo + brand */}
        <Link to="/" className="flex items-center gap-2">
          <img
            src="/sahithLogo.jpg"
            alt="Sahitha Printers"
            className="h-12 w-auto object-contain"
            loading="eager"
            decoding="async"
          />
          <span className="hidden sm:block font-semibold" style={{ color: NAVY }}>
            Sahitha Printers
          </span>
        </Link>

        {/* Center links */}
        <div className="ml-6 hidden md:flex items-center gap-5 text-sm">

          {/* Products, About, Need Help? → visible to GUESTS and CUSTOMERS only */}
          {showPublicLinks && (
            <>
              <Link to="/products" className="hover:underline" style={{ color: NAVY }}>
                Products
              </Link>
              <Link to="/about" className="hover:underline" style={{ color: NAVY }}>
                About
              </Link>
              <Link to="/support" className="hover:underline" style={{ color: NAVY }}>
                Need Help?
              </Link>
            </>

          )}
        </div>

        {/* SEARCH → visible to GUESTS and CUSTOMERS; compact width */}
        {showPublicLinks && (
          <div
            ref={boxRef}
            className="ml-4 hidden md:block relative w-[220px] md:w-[240px] lg:w-[280px]"
          >
            <div
              className="flex items-center gap-2 rounded-xl bg-white px-3 py-1.5 text-sm"
              style={{ border: `1px solid ${GREY}`, color: NAVY }}
            >
              <IconSearch className="h-4 w-4" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && suggestions.length > 0) {
                    e.preventDefault();
                    goToProduct(suggestions[0]._id);
                  }
                }}
                placeholder="Search products…"
                className="w-full outline-none bg-transparent placeholder-gray-400"
                style={{ color: NAVY }}
              />
            </div>

            {open && suggestions.length > 0 && (
              <ul className="absolute z-50 mt-1 w-full rounded-xl bg-white shadow ring-1 ring-slate-200 max-h-72 overflow-auto">
                {suggestions.map((p) => (
                  <li key={p._id}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        goToProduct(p._id);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-gray-50 text-sm"
                      style={{ color: NAVY }}
                      title={p.productName}
                    >
                      {p.productName}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Right: phone + auth */}
        <div className="ml-auto flex items-center gap-2">
          <a
            href={LAND_PHONE_TEL}
            className="hidden sm:inline-flex btn btn-sm items-center gap-2 bg-white hover:bg-gray-50"
            style={{ borderColor: GREY, color: NAVY, borderWidth: 1 }}
            title="Call land line"
          >
            <IconPhone className="h-4 w-4" />
            <span className="font-medium">{LAND_PHONE_LABEL}</span>
          </a>

          {!user ? (
            <Link
              className="btn btn-sm inline-flex items-center gap-2 border-none text-white"
              style={{ background: NAVY }}
              to="/login"
            >
              <IconLogin className="h-4 w-4" />
              Login
            </Link>
          ) : (
            <>
              {/* Greeting button → links to profile; shows first name */}
              <Link
                className="btn btn-sm inline-flex items-center gap-2 bg-white hover:bg-gray-50"
                style={{ borderColor: GREY, color: NAVY, borderWidth: 1 }}
                to="/account/profile"
                title="Open your profile"
              >
                <IconUser className="h-4 w-4" />
                <span className="font-medium">
                  Hi, {displayName || "there"} <span aria-hidden>👋</span>
                </span>
              </Link>

              {/* Dashboard → all signed-in EXCEPT customers */}
              {!isCustomer && (
                <button
                  className="btn btn-sm inline-flex items-center gap-2 bg-white hover:bg-gray-50"
                  style={{ borderColor: GREY, color: NAVY, borderWidth: 1 }}
                  onClick={goDashboard}
                >
                  <IconGauge className="h-4 w-4" />
                  Dashboard
                </button>
              )}

              <button
                className="btn btn-sm inline-flex items-center gap-2 text-white border-none"
                style={{ background: NAVY }}
                onClick={() => {
                  logout();
                  navigate("/");
                }}
                title="Sign out"
              >
                <IconLogout className="h-4 w-4" />
                <span className="font-medium">Logout</span>
              </button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
