// frontend/src/pages/customer/orders/OrderCreate.jsx
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  fetchQuotation,
  getBankAccounts,
  createOrder,
  getCurrentCustomerIdStrict,
} from "../../../services/api";

/* ===== Leaflet (no card, no key) ===== */
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-routing-machine/dist/leaflet-routing-machine.css"; 
//leaflet-routing-machine → draws driving routes between points using a routing engine (here OSRM)
import "leaflet-routing-machine";

/* --- Fix default marker icons in many bundlers --- */
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import iconUrl from "leaflet/dist/images/marker-icon.png"; //marker images
import shadowUrl from "leaflet/dist/images/marker-shadow.png";
L.Icon.Default.mergeOptions({ iconRetinaUrl, iconUrl, shadowUrl });

/* ===== Theme ===== */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const WHITE = "#FFFFFF";

//The fixed shop location
/* ====== Shop location (exact) ====== */
const SHOP = {
  name: "Sahitha Printers (Pannipitiya)",
  lat: 6.846484,
  lng: 79.948782,
  address: "175 High Level Rd, Pannipitiya 10230, Sri Lanka",
};


// Typing an address → geocoding → drawing a route

/* Simple helper: geocode with Nominatim (free) */
// from adress text field get the location  
async function geocodeAddress(query) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", "1");
  const res = await fetch(url.toString(), { headers: { "Accept-Language": "en" } });
  if (!res.ok) throw new Error("Geocoding failed");
  const arr = await res.json();
  if (!arr?.length) throw new Error("No results for that address");
  const a = arr[0];
  return { lat: Number(a.lat), lng: Number(a.lon), displayName: a.display_name };
}

export default function OrderCreate() {
  const nav = useNavigate();
  const { search } = useLocation();
  const quotationId = new URLSearchParams(search).get("quotationId");

  const [q, setQ] = useState(null);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);

  // 👇 Default to "pickup" (requested)
  const [deliveryMode, setDeliveryMode] = useState("pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [advanceAmount, setAdvanceAmount] = useState(0);
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [noCustomer, setNoCustomer] = useState(false);
  const [forbidden, setForbidden] = useState(false);

  /* ===== Map state/refs ===== */
  const mapRef = useRef(null);
  const routeRef = useRef(null);      // L.Routing.Control
  const originMarkerRef = useRef(null);
  const [distanceText, setDistanceText] = useState("");
  const [durationText, setDurationText] = useState("");
  const [mapError, setMapError] = useState("");

  // --- helper: remove route + markers + map (used when switching to pickup)
  const cleanupMap = useCallback(() => {
    try {
      if (routeRef.current) {
        routeRef.current.remove();
        routeRef.current = null;
      }
      if (originMarkerRef.current) {
        originMarkerRef.current.remove();
        originMarkerRef.current = null;
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    } catch {}
    setDistanceText("");
    setDurationText("");
    setMapError("");
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);

        let cid;
        try { cid = await getCurrentCustomerIdStrict(); } catch { cid = null; }
        if (!alive) return;
        if (!cid) { setNoCustomer(true); return; }

        const data = await fetchQuotation(quotationId);
        if (!alive) return;
        if (!data) { setQ(null); return; }

        const qCustomerId =
          data?.customerId?._id ?? data?.customerId ?? data?.customer?._id ?? null;
        if (qCustomerId && String(qCustomerId) !== String(cid)) {
          setForbidden(true);
          return;
        }

        setQ(data);

        const b = await getBankAccounts();
        if (!alive) return;
        setBanks(b || []);
        setAdvanceAmount(Math.round((data?.finalPrice || 0) * 0.3)); // 30%
      } catch {
        alert("Failed to load quotation/bank details");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [quotationId]);

  const total = q?.finalPrice || 0;
  const finalDue = useMemo(
    () => Math.max(total - Number(advanceAmount || 0), 0),
    [total, advanceAmount]
  );

  /* ===== Mount the Leaflet map (shows shop marker even with no address) ===== */
  const mountMapIfNeeded = useCallback(() => {
    const el = document.getElementById("deliveryMap");
    if (!el) return;

    if (!mapRef.current) {
      const map = L.map(el, {
        center: [SHOP.lat, SHOP.lng],
        zoom: 14,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      L.marker([SHOP.lat, SHOP.lng]).addTo(map).bindPopup(SHOP.name).openPopup();

      mapRef.current = map;
      setTimeout(() => mapRef.current && mapRef.current.invalidateSize(), 0);
    } else {
      setTimeout(() => mapRef.current && mapRef.current.invalidateSize(), 0);
    }
  }, []);

  // Toggle behavior
  // Delivery selected → show/mount the map.

// Pickup selected → tear everything down.
  useEffect(() => {
    if (deliveryMode === "delivery") {
      mountMapIfNeeded();
    } else {
      cleanupMap();
    }
  }, [deliveryMode, mountMapIfNeeded, cleanupMap]);

  // Routing (drawing the line and computing distance/ETA)
  /* ===== Draw route for a typed address ===== */
  const showRoute = useCallback(async () => {
    try {
      if (!deliveryAddress.trim()) {
        setMapError("Please enter a delivery address.");
        return;
      }
      setMapError("");
      mountMapIfNeeded();

      const origin = await geocodeAddress(deliveryAddress.trim());

      if (routeRef.current) routeRef.current.remove();
      if (originMarkerRef.current) originMarkerRef.current.remove();
      routeRef.current = null;
      originMarkerRef.current = null;

      const control = L.Routing.control({
        waypoints: [L.latLng(origin.lat, origin.lng), L.latLng(SHOP.lat, SHOP.lng)],
        lineOptions: { styles: [{ color: "#2F53FF", opacity: 0.95, weight: 6 }] },
        show: false,
        addWaypoints: false,
        routeWhileDragging: false,
        draggableWaypoints: false,
        fitSelectedRoutes: true,
        showAlternatives: false,
        router: L.Routing.osrmv1({
          serviceUrl: "https://router.project-osrm.org/route/v1",
          profile: "driving",
        }),
      })
        .on("routesfound", (e) => {
          const r = e.routes?.[0];
          if (!r) return;
          const km = (r.summary.totalDistance / 1000).toFixed(1);
          const mins = Math.round(r.summary.totalTime / 60);
          const h = Math.floor(mins / 60);
          const m = mins % 60;
          const eta = h > 0 ? `${h}h ${m}m` : `${m}m`;
          setDistanceText(`${km} km`);
          setDurationText(eta);
        })
        .on("routingerror", () => {
          setMapError("Couldn’t find a route for that address. Please refine it.");
          setDistanceText("");
          setDurationText("");
        })
        .addTo(mapRef.current);

      originMarkerRef.current = L.marker([origin.lat, origin.lng])
        .addTo(mapRef.current)
        .bindPopup(origin.displayName);

      routeRef.current = control;

      setTimeout(() => mapRef.current && mapRef.current.invalidateSize(), 0);
    } catch (err) {
      console.error(err);
      setMapError("Couldn’t geocode that address. Try adding city/area.");
      setDistanceText("");
      setDurationText("");
    }
  }, [deliveryAddress, mountMapIfNeeded]);

  /* ===== Route from live location (HTML5 Geolocation) ===== */
  const routeFromLiveLocation = useCallback(() => {
    setMapError("");
    if (!navigator.geolocation) {
      setMapError("Geolocation is not supported by your browser.");
      return;
    }
    mountMapIfNeeded();
// “Route from my location” (live location)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;

        if (routeRef.current) routeRef.current.remove();
        if (originMarkerRef.current) originMarkerRef.current.remove();
        routeRef.current = null;
        originMarkerRef.current = null;

        const control = L.Routing.control({
          waypoints: [L.latLng(lat, lng), L.latLng(SHOP.lat, SHOP.lng)],
          lineOptions: { styles: [{ color: "#2F53FF", opacity: 0.95, weight: 6 }] },
          show: false,
          addWaypoints: false,
          routeWhileDragging: false,
          draggableWaypoints: false,
          fitSelectedRoutes: true,
          showAlternatives: false,
          router: L.Routing.osrmv1({
            serviceUrl: "https://router.project-osrm.org/route/v1",
            profile: "driving",
          }),
        })
          .on("routesfound", (e) => {
            const r = e.routes?.[0];
            if (!r) return;
            const km = (r.summary.totalDistance / 1000).toFixed(1);
            const mins = Math.round(r.summary.totalTime / 60);
            const h = Math.floor(mins / 60);
            const m = mins % 60;
            const eta = h > 0 ? `${h}h ${m}m` : `${m}m`;
            setDistanceText(`${km} km`);
            setDurationText(eta);
          })
          .on("routingerror", () => {
            setMapError("Couldn’t compute route from your location.");
            setDistanceText("");
            setDurationText("");
          })
          .addTo(mapRef.current);

        originMarkerRef.current = L.marker([lat, lng])
          .addTo(mapRef.current)
          .bindPopup("Your location");

        routeRef.current = control;

        setTimeout(() => mapRef.current && mapRef.current.invalidateSize(), 0);
      },
      (err) => {
        if (err?.code === 1) {
          setMapError("Location permission denied. Please use the address field.");
        } else {
          setMapError("Couldn’t get your location. Try typing the address.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [mountMapIfNeeded]);


  const onSubmit = async (e) => {
    e.preventDefault();
    if (!q?._id) return;
    if (deliveryMode === "delivery" && !deliveryAddress.trim())
      return alert("Please enter delivery address");
    if (!file) return alert("Please upload the advance payment slip");

    try {
      setSubmitting(true);
      const created = await createOrder({
        quotationId: q._id,
        deliveryMode,
        deliveryAddress,
        advanceAmount: Number(advanceAmount || 0),
        advanceReceipt: file,
      });
      nav(`/customer/orders/${created._id}`);
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to place order");
    } finally {
      setSubmitting(false);
    }
  };

  if (!loading && noCustomer) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <div className="text-red-600 mb-2">Please sign in as a customer to place an order.</div>
        <Link to="/login" className="text-indigo-600 hover:underline">Go to login</Link>
      </div>
    );
  }
  if (!loading && forbidden) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        You do not have access to this quotation.
        <div className="mt-2">
          <Link to="/customer/quotations" className="text-indigo-600 hover:underline">← Back</Link>
        </div>
      </div>
    );
  }
  if (loading) return <div className="p-6 max-w-xl mx-auto">Loading…</div>;
  if (!q) return <div className="p-6 max-w-xl mx-auto">Quotation not found</div>;

  if (q.status !== "accepted" || q.finalPrice == null) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        This quotation is not eligible for ordering yet.
        <div className="mt-2">
          <Link to="/customer/quotations" className="text-indigo-600 hover:underline">← Back</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: CLOUD }}>
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold" style={{ color: NAVY }}>Place Order</h1>
          <Link to={`/customer/quotations/${q._id}`} className="hover:underline" style={{ color: NAVY }}>
            ← Back to quotation
          </Link>
        </div>

        {/* Top summary row */}
        <div className="grid gap-6 md:grid-cols-2 mb-8">
          <Card title="Quotation Summary">
            <Item label="Quotation #" value={q.quotationNo} />
            <Item label="Product" value={q.productId?.productName} />
            <Item label="Qty" value={q.quantity} />
            <Item label="Color/Sides" value={`${q.colorMode} / ${q.sides}`} />
            <Item label="Total Price" value={`Rs. ${(q.finalPrice || 0).toLocaleString()}`} />
          </Card>
          <Card title="Bank Details">
            <div className="text-sm">
              {banks.map((b, i) => (
                <div key={i} className="mb-3">
                  <div className="font-medium">{b.bank}</div>
                  <div>{b.accountName}</div>
                  <div>Account: {b.accountNumber}</div>
                  <div>Branch: {b.branch}</div>
                </div>
              ))}
              {banks.length === 0 && <div className="text-gray-500">No bank details available.</div>}
            </div>
          </Card>
        </div>

        {/* Main two-column layout */}
        <form onSubmit={onSubmit} className="grid gap-6 md:grid-cols-2">
          {/* LEFT: Delivery */}
          <div className="shadow rounded-2xl p-6" style={{ background: WHITE }}>
            <SectionTitle n={1} title="Delivery" />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                  Delivery Mode
                </label>
                <select
                  className="w-full border rounded-lg p-2.5 focus:outline-none focus:ring-2"
                  style={{ borderColor: CLOUD, background: WHITE }}
                  value={deliveryMode}
                  onChange={(e) => setDeliveryMode(e.target.value)}
                >
                  <option value="delivery">Delivery to address</option>
                  <option value="pickup">Pickup at shop</option>
                </select>
              </div>

              {/* Pickup description (requested) */}
              {deliveryMode === "pickup" && (
                <div className="md:col-span-2">
                  <div
                    className="rounded-xl p-4 text-sm"
                    style={{ background: "#F8FAFC", border: `1px solid ${CLOUD}` }}
                  >
                    <div className="font-medium mb-1" style={{ color: NAVY }}>
                      Pick up from {SHOP.name}
                    </div>
                    <div className="text-gray-700">
                      {SHOP.address}. When your order status is <span className="font-medium">ready / completed</span>,
                      please visit the shop with your <span className="font-medium">Order #</span> and
                      a copy of the <span className="font-medium">advance payment slip</span> to collect.
                      For directions, you may use the map on the Delivery option or call <span className="font-medium">011 284 1251</span>.
                    </div>
                  </div>
                </div>
              )}

              {deliveryMode === "delivery" && (
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                    Delivery Address
                  </label>
                  <input
                    id="deliveryAddressInput"
                    className="w-full border rounded-lg p-2.5 focus:outline-none focus:ring-2"
                    style={{ borderColor: CLOUD, background: WHITE }}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Type your address (ex: No. 25, High Level Rd, Maharagama)"
                  />
                </div>
              )}
            </div>

            {/* Route helper (delivery only) */}
            {deliveryMode === "delivery" && (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={showRoute}
                    className="px-4 py-2 rounded-lg border hover:opacity-90"
                    style={{ borderColor: NAVY, color: NAVY, background: WHITE }}
                  >
                    Show route to {SHOP.name}
                  </button>
                  <button
                    type="button"
                    onClick={routeFromLiveLocation}
                    className="px-4 py-2 rounded-lg border hover:opacity-90"
                    style={{ borderColor: NAVY, color: NAVY, background: WHITE }}
                    title="Use your current location and draw the route here"
                  >
                    Route from my location
                  </button>

                  {distanceText && (
                    <div className="text-sm" style={{ color: NAVY }}>
                      Distance: <span className="font-medium">{distanceText}</span> &nbsp;•&nbsp;
                      ETA: <span className="font-medium">{durationText}</span>
                    </div>
                  )}
                </div>

                {mapError && <div className="text-sm text-red-600">{mapError}</div>}

                <div
                  id="deliveryMap"
                  style={{
                    width: "100%",
                    height: 360,
                    borderRadius: 12,
                    overflow: "hidden",
                    border: `1px solid ${CLOUD}`,
                    background: WHITE,
                  }}
                />
                <div className="text-xs text-gray-500">
                  Tip: Adjust the address and click “Show route” again.
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Advance payment card */}
          <div className="shadow rounded-2xl p-6 h-fit" style={{ background: WHITE }}>
            <SectionTitle n={2} title="Advance Payment" />
            <div className="grid gap-4">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                  Advance Amount <span className="text-gray-500">(30% fixed)</span>
                </label>
                <input
                  type="number"
                  min={0}
                  className="w-full border rounded-lg p-2.5"
                  style={{ borderColor: CLOUD, background: "#F8FAFC" }}
                  value={advanceAmount}
                  readOnly
                />
                <p className="text-xs text-gray-500 mt-1">
                  This is auto-calculated as 30% of the total.
                </p>
              </div>

              <div className="text-sm" style={{ color: NAVY }}>
                Final due after advance:&nbsp;
                <span className="font-semibold">Rs. {finalDue.toLocaleString()}</span>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                  Upload Advance Slip <span className="text-gray-500">(required)</span>
                </label>
                <div
                  className="border-2 border-dashed rounded-xl p-4"
                  style={{ borderColor: CLOUD, background: WHITE }}
                >
                  <input
                    type="file"
                    required
                    accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    Accepted: PDF, PNG, JPG, JPEG, TIF/TIFF, WEBP
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-lg text-white hover:opacity-90 disabled:opacity-50"
                  style={{ background: "#059669" }}
                >
                  {submitting ? "Placing…" : "Place Order"}
                </button>
              </div>
            </div>

            
          </div>

        <div
  className="shadow rounded-2xl p-6 h-fit md:col-start-2 md:col-span-1"
  style={{ background: WHITE }}
>

           <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                  Enter you name : <span className="text-gray-500"></span>
                </label>
                  <input
              type="text"
              name="dummyName"
              placeholder="Type your name in here..."
              className="w-full border rounded-lg p-2.5"
              style={{ borderColor: CLOUD, background: WHITE }}
            />
               

            
          </div>

          
        </form>

        {/* Helpful tips (updated for this form) */}
        <div className="mt-8 shadow rounded-2xl p-6" style={{ background: WHITE }}>
          <SectionTitle n={3} title="Helpful tips" />
          <div className="grid md:grid-cols-2 gap-4 text-sm text-gray-700">
            <ul className="list-disc pl-5 space-y-1">
              <li>You can choose <span className="font-medium">Pickup</span> or <span className="font-medium">Delivery</span>.</li>
              <li>If you choose Delivery, enter a clear <span className="font-medium">address</span> and use the buttons to draw the route.</li>
              <li>An <span className="font-medium">advance payment (30%)</span> is required to place the order.</li>
            </ul>
            <ul className="list-disc pl-5 space-y-1">
              <li>Upload a clear photo or PDF of your <span className="font-medium">advance slip</span>.</li>
              <li>Keep your <span className="font-medium">Order #</span> and slip for pickup or verification.</li>
              <li>Questions? Call us at <span className="font-medium">011 284 1251</span>.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ n, title }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div
        className="w-7 h-7 rounded-full flex items-center justify-center text-white text-sm"
        style={{ background: NAVY }}
      >
        {n}
      </div>
      <div className="font-semibold" style={{ color: NAVY }}>{title}</div>
    </div>
  );
}

function Card({ title, children }) {
  return (
    <div className="shadow rounded-2xl p-6" style={{ background: WHITE }}>
      <div className="font-semibold mb-3" style={{ color: NAVY }}>{title}</div>
      {children}
    </div>
  );
}
function Item({ label, value }) {
  return (
    <div className="flex text-sm justify-between py-1">
      <div className="text-gray-600">{label}</div>
      <div className="font-medium">{value ?? "—"}</div>
    </div>
  );
}
