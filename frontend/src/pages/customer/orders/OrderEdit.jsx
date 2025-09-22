import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  API_BASE,
  getOrder,
  updateMyOrder,
  getCurrentCustomerIdStrict,
} from "../../../services/api";

/* ===== Leaflet (no card, no key) ===== */
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-routing-machine/dist/leaflet-routing-machine.css";
import "leaflet-routing-machine";

/* --- Fix marker icons --- */
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";
L.Icon.Default.mergeOptions({ iconRetinaUrl, iconUrl, shadowUrl });

/* ===== Theme ===== */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const WHITE = "#FFFFFF";
const GREEN = "#059669";

/* ====== Shop location (exact) ====== */
const SHOP = {
  name: "Sahitha Printers (Pannipitiya)",
  lat: 6.846484,
  lng: 79.948782,
  address: "175 High Level Rd, Pannipitiya 10230, Sri Lanka",
};

/* Simple helper: geocode with Nominatim (free) */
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

export default function OrderEdit() {
  const nav = useNavigate();
  const { id } = useParams();

  const [o, setO] = useState(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  // editable fields
  const [deliveryMode, setDeliveryMode] = useState("pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [advanceFile, setAdvanceFile] = useState(null);

  // map state/refs
  const mapRef = useRef(null);
  const routeRef = useRef(null);
  const originMarkerRef = useRef(null);
  const [distanceText, setDistanceText] = useState("");
  const [durationText, setDurationText] = useState("");
  const [mapError, setMapError] = useState("");

  const cleanupMap = useCallback(() => {
    try {
      if (routeRef.current) { routeRef.current.remove(); routeRef.current = null; }
      if (originMarkerRef.current) { originMarkerRef.current.remove(); originMarkerRef.current = null; }
      if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }
    } catch {}
    setDistanceText(""); setDurationText(""); setMapError("");
  }, []);

  // load order + ownership check
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        const cid = await getCurrentCustomerIdStrict(); // throws if not a customer
        if (!alive) return;

        const data = await getOrder(id);
        if (!alive) return;

        // own order?
        const own = String(data?.customerId?._id || data?.customerId) === String(cid);
        if (!own) { setForbidden(true); return; }

        // only allow submitted
        if (data?.status !== "submitted") {
          alert("This order cannot be edited because it is not SUBMITTED.");
          nav(`/customer/orders/${id}`);
          return;
        }

        setO(data);
        setDeliveryMode(data.deliveryMode || "pickup");
        setDeliveryAddress(data.deliveryAddress || "");
      } catch (e) {
        console.error(e);
        alert("Failed to load order");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [id, nav]);

  const total = o?.totalPrice || 0;
  const advanceAmount = useMemo(() => {
    const a = o?.payments?.advance?.amount;
    return a != null ? Number(a) : Math.round(total * 0.3);
  }, [o, total]);
  const finalDue = useMemo(() => Math.max(total - Number(advanceAmount || 0), 0), [total, advanceAmount]);

  const mountMapIfNeeded = useCallback(() => {
    const el = document.getElementById("deliveryMap");
    if (!el) return;
    if (!mapRef.current) {
      const map = L.map(el, { center: [SHOP.lat, SHOP.lng], zoom: 14, zoomControl: true });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> contributors',
        maxZoom: 19,
      }).addTo(map);
      L.marker([SHOP.lat, SHOP.lng]).addTo(map).bindPopup(SHOP.name).openPopup();
      mapRef.current = map;
      setTimeout(() => mapRef.current && mapRef.current.invalidateSize(), 0);
    } else {
      setTimeout(() => mapRef.current && mapRef.current.invalidateSize(), 0);
    }
  }, []);

  useEffect(() => {
    if (deliveryMode === "delivery") mountMapIfNeeded(); else cleanupMap();
  }, [deliveryMode, mountMapIfNeeded, cleanupMap]);

  const showRoute = useCallback(async () => {
    try {
      if (!deliveryAddress.trim()) { setMapError("Please enter a delivery address."); return; }
      setMapError(""); mountMapIfNeeded();
      const origin = await geocodeAddress(deliveryAddress.trim());
      if (routeRef.current) routeRef.current.remove();
      if (originMarkerRef.current) originMarkerRef.current.remove();
      routeRef.current = null; originMarkerRef.current = null;

      const control = L.Routing.control({
        waypoints: [L.latLng(origin.lat, origin.lng), L.latLng(SHOP.lat, SHOP.lng)],
        lineOptions: { styles: [{ color: "#2F53FF", opacity: 0.95, weight: 6 }] },
        show: false, addWaypoints: false, routeWhileDragging: false,
        draggableWaypoints: false, fitSelectedRoutes: true, showAlternatives: false,
        router: L.Routing.osrmv1({ serviceUrl: "https://router.project-osrm.org/route/v1", profile: "driving" }),
      })
      .on("routesfound", (e) => {
        const r = e.routes?.[0]; if (!r) return;
        const km = (r.summary.totalDistance / 1000).toFixed(1);
        const mins = Math.round(r.summary.totalTime / 60);
        const h = Math.floor(mins / 60), m = mins % 60;
        setDistanceText(`${km} km`); setDurationText(h > 0 ? `${h}h ${m}m` : `${m}m`);
      })
      .on("routingerror", () => { setMapError("Couldn’t find a route."); setDistanceText(""); setDurationText(""); })
      .addTo(mapRef.current);

      originMarkerRef.current = L.marker([origin.lat, origin.lng]).addTo(mapRef.current).bindPopup(origin.displayName);
      routeRef.current = control;
      setTimeout(() => mapRef.current && mapRef.current.invalidateSize(), 0);
    } catch (err) {
      console.error(err);
      setMapError("Couldn’t geocode that address. Try adding city/area.");
      setDistanceText(""); setDurationText("");
    }
  }, [deliveryAddress, mountMapIfNeeded]);

  const routeFromLiveLocation = useCallback(() => {
    setMapError("");
    if (!navigator.geolocation) { setMapError("Geolocation is not supported by your browser."); return; }
    mountMapIfNeeded();
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        if (routeRef.current) routeRef.current.remove();
        if (originMarkerRef.current) originMarkerRef.current.remove();
        routeRef.current = null; originMarkerRef.current = null;

        const control = L.Routing.control({
          waypoints: [L.latLng(lat, lng), L.latLng(SHOP.lat, SHOP.lng)],
          lineOptions: { styles: [{ color: "#2F53FF", opacity: 0.95, weight: 6 }] },
          show: false, addWaypoints: false, routeWhileDragging: false,
          draggableWaypoints: false, fitSelectedRoutes: true, showAlternatives: false,
          router: L.Routing.osrmv1({ serviceUrl: "https://router.project-osrm.org/route/v1", profile: "driving" }),
        })
        .on("routesfound", (e) => {
          const r = e.routes?.[0]; if (!r) return;
          const km = (r.summary.totalDistance / 1000).toFixed(1);
          const mins = Math.round(r.summary.totalTime / 60);
          const h = Math.floor(mins / 60), m = mins % 60;
          setDistanceText(`${km} km`); setDurationText(h > 0 ? `${h}h ${m}m` : `${m}m`);
        })
        .on("routingerror", () => { setMapError("Couldn’t compute route from your location."); setDistanceText(""); setDurationText(""); })
        .addTo(mapRef.current);

        originMarkerRef.current = L.marker([lat, lng]).addTo(mapRef.current).bindPopup("Your location");
        routeRef.current = control;
        setTimeout(() => mapRef.current && mapRef.current.invalidateSize(), 0);
      },
      (err) => {
        if (err?.code === 1) setMapError("Location permission denied. Please use the address field.");
        else setMapError("Couldn’t get your location. Try typing the address.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [mountMapIfNeeded]);

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      await updateMyOrder(o._id, {
        deliveryMode,
        deliveryAddress,
        advanceReceipt: advanceFile || undefined, // optional
      });
      nav(`/customer/orders/${o._id}`);
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update order");
    }
  };

  if (loading) return <div className="p-6 max-w-xl mx-auto">Loading…</div>;
  if (forbidden) return <div className="p-6 max-w-xl mx-auto">Forbidden</div>;
  if (!o) return <div className="p-6 max-w-xl mx-auto">Order not found</div>;

  return (
    <div className="min-h-screen" style={{ background: CLOUD }}>
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold" style={{ color: NAVY }}>Edit Order</h1>
          <Link to={`/customer/orders/${o._id}`} className="hover:underline" style={{ color: NAVY }}>
            ← Back to order
          </Link>
        </div>

        {/* Order summary */}
        <div className="grid gap-6 md:grid-cols-2 mb-8">
          <Card title="Order Summary">
            <Item label="Order #" value={o.orderNo} />
            <Item label="Product" value={o.productId?.productName} />
            <Item label="Total Price" value={`Rs. ${Number(o.totalPrice || 0).toLocaleString()}`} />
            <Item label="Status" value={o.status} />
          </Card>
          <Card title="Advance Payment">
            <div className="text-sm">
              <div className="mb-2">Amount (fixed 30%): <span className="font-semibold">Rs. {advanceAmount.toLocaleString()}</span></div>
              <div className="mb-2">
                {o?.payments?.advance?.receiptUrl ? (
                  <a href={`${API_BASE}${o.payments.advance.receiptUrl}`} target="_blank" rel="noreferrer" className="text-indigo-600 underline">
                    View current advance slip
                  </a>
                ) : (
                  <span className="text-gray-500">No advance slip on file.</span>
                )}
              </div>
              <div className="text-xs text-gray-500">
                You may upload a new file below to replace it (verification will reset).
              </div>
            </div>
          </Card>
        </div>

        <form onSubmit={onSubmit} className="grid gap-6 md:grid-cols-2">
          {/* LEFT: Delivery */}
          <div className="shadow rounded-2xl p-6" style={{ background: WHITE }}>
            <SectionTitle n={1} title="Delivery" />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>Delivery Mode</label>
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

              {deliveryMode === "pickup" && (
                <div className="md:col-span-2">
                  <div className="rounded-xl p-4 text-sm" style={{ background: "#F8FAFC", border: `1px solid ${CLOUD}` }}>
                    <div className="font-medium mb-1" style={{ color: NAVY }}>Pick up from {SHOP.name}</div>
                    <div className="text-gray-700">{SHOP.address}</div>
                  </div>
                </div>
              )}

              {deliveryMode === "delivery" && (
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                    Delivery Address
                  </label>
                  <input
                    className="w-full border rounded-lg p-2.5 focus:outline-none focus:ring-2"
                    style={{ borderColor: CLOUD, background: WHITE }}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Type your address"
                  />
                </div>
              )}
            </div>

            {deliveryMode === "delivery" && (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" onClick={showRoute}
                          className="px-4 py-2 rounded-lg border hover:opacity-90"
                          style={{ borderColor: NAVY, color: NAVY, background: WHITE }}>
                    Show route to {SHOP.name}
                  </button>
                  <button type="button" onClick={routeFromLiveLocation}
                          className="px-4 py-2 rounded-lg border hover:opacity-90"
                          style={{ borderColor: NAVY, color: NAVY, background: WHITE }}>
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

                <div id="deliveryMap" style={{
                  width: "100%", height: 360, borderRadius: 12, overflow: "hidden",
                  border: `1px solid ${CLOUD}`, background: WHITE
                }} />
              </div>
            )}
          </div>

          {/* RIGHT: Replace advance slip */}
          <div className="shadow rounded-2xl p-6 h-fit" style={{ background: WHITE }}>
            <SectionTitle n={2} title="Replace Advance Slip (optional)" />
            <div className="grid gap-4">
              <div className="text-sm" style={{ color: NAVY }}>
                Final due after advance:&nbsp;
                <span className="font-semibold">Rs. {finalDue.toLocaleString()}</span>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: NAVY }}>
                  Upload New Advance Slip (optional)
                </label>
                <div className="border-2 border-dashed rounded-xl p-4" style={{ borderColor: CLOUD, background: WHITE }}>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp"
                    onChange={(e) => setAdvanceFile(e.target.files?.[0] || null)}
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    Accepted: PDF, PNG, JPG, JPEG, TIF/TIFF, WEBP
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button className="px-5 py-2.5 rounded-lg text-white hover:opacity-90"
                        style={{ background: GREEN }}>
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function SectionTitle({ n, title }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-sm" style={{ background: NAVY }}>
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
