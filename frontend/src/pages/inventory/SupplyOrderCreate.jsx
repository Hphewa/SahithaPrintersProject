// frontend/src/pages/inventory/SupplyOrderCreate.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  listRawMaterials,
  getRawMaterial,
  suppliersForMaterial,
  createSupplyOrder,
  snoozeAlert,
} from "../../services/api";

/* ---------- Palette ---------- */
const C = {
  bgSoft: "#F6F8FB",
  panel: "#FFFFFF",
  border: "#E6EAF0",
  navy: "#0B1F44",
  navySoft: "#102a5c",
  ink: "#0F172A",
  text: "#334155",
  sub: "#6B7280",
  blueSoft: "#EFF6FF",
  tealSoft: "#ECFDF5",
  amberSoft: "#FFFBEB",
  roseSoft: "#FEF2F2",
  okText: "#065F46",
  lowText: "#991B1B",
  accent: "#2563EB",
};

const fmtLKR = (n) =>
  typeof n === "number" && isFinite(n)
    ? new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(n)
    : "—";

// helper: Date -> "YYYY-MM-DD"
const toYMD = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};

export default function SupplyOrderCreate() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  // deep-link presets
  const presetMaterialId = params.get("material") || "";
  const presetQty = params.get("qty") || "";
  const alertId = params.get("alert") || "";

  // data
  const [materials, setMaterials] = useState([]);
  const [mat, setMat] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [supplierId, setSupplierId] = useState("");

  // form
  const [quantity, setQuantity] = useState("");
  const [needDate, setNeedDate] = useState("");
  const [note, setNote] = useState("");

  // ui
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const sortByCheapest = (arr) =>
    (arr || [])
      .slice()
      .sort(
        (a, b) =>
          (a?.price ?? Number.POSITIVE_INFINITY) -
          (b?.price ?? Number.POSITIVE_INFINITY),
      );

  /* ---------- Load ---------- */
  useEffect(() => {
    (async () => {
      setErr("");
      try {
        if (presetMaterialId) {
          const res = await getRawMaterial(presetMaterialId);
          const m = res?.data?.data ?? res?.data ?? res;
          setMat(m);

          const s = await suppliersForMaterial(presetMaterialId);
          const sorted = sortByCheapest(s);
          setSuppliers(sorted);
          if (sorted.length) setSupplierId(sorted[0].supplierId);
          if (presetQty) setQuantity(String(presetQty));
        } else {
          const res = await listRawMaterials();
          const arr = Array.isArray(res) ? res : res?.data || res?.items || [];
          setMaterials(arr);
        }
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      }
    })();
  }, [presetMaterialId, presetQty]);

  const onMaterialChange = async (id) => {
    setErr("");
    setMat(null);
    setSuppliers([]);
    setSupplierId("");
    if (!id) return;

    try {
      const quick = materials.find((x) => x._id === id);
      setMat(quick || null);

      if (!quick?.materialId || !quick?.category) {
        const res = await getRawMaterial(id);
        const m = res?.data?.data ?? res?.data ?? res;
        setMat(m);
      }

      const s = await suppliersForMaterial(id);
      const sorted = sortByCheapest(s);
      setSuppliers(sorted);
      if (sorted.length) setSupplierId(sorted[0].supplierId);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    }
  };

  /* ---------- Derived ---------- */
  const lowStock =
    mat && Number(mat.quantity) <= Number(mat.reorderLevel || 0);

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.supplierId === supplierId) || null,
    [suppliers, supplierId],
  );

  const unitPrice = selectedSupplier?.price ?? null;
  const qtyNum = useMemo(() => {
    const n = Number(quantity);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [quantity]);
  const totalCost = unitPrice != null ? qtyNum * unitPrice : null;
  const advancePayment = totalCost != null ? totalCost / 2 : null;

  // ---- DATE VALIDATION (min = max(today, today + leadTimeDays)) ----
  const today = useMemo(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate()); // midnight local
  }, []);
  const leadDays = selectedSupplier?.leadTimeDays ?? 0;
  const minAllowedDateObj = useMemo(() => {
    const base = new Date(today);
    if (Number.isFinite(leadDays) && leadDays > 0) {
      base.setDate(base.getDate() + leadDays);
    }
    return base; // already >= today
  }, [today, leadDays]);
  const minAllowedDate = toYMD(minAllowedDateObj);

  /* ---------- Submit ---------- */
  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");

    if (!mat?._id) return setErr("Please select a raw material.");
    if (!supplierId) return setErr("Please choose a supplier.");
    const qty = Number(quantity);
    if (!qty || qty < 1) return setErr("Quantity must be at least 1.");

    // Validate needDate if provided (defensive check even with HTML min)
    if (needDate && needDate < minAllowedDate) {
      return setErr(
        `Need date must be on or after ${minAllowedDate}${
          leadDays > 0 ? ` (supplier lead time: ${leadDays} day${leadDays > 1 ? "s" : ""})` : ""
        }.`
      );
    }

    try {
      setBusy(true);
      await createSupplyOrder({
        materialId: mat._id,
        supplierId,
        quantity: qty,
        needDate: needDate || undefined,
        note: note?.trim() || "",
      });

      if (alertId) {
        await snoozeAlert(alertId, 60 * 48).catch(() => {});
      }

      navigate("/inventory/supply-orders");
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ background: C.bgSoft, minHeight: "100vh" }}>
      <style>{`
        .so-wrap { width: 98vw; max-width: 1200px; }
        .panel { background:${C.panel}; border:1px solid ${C.border}; border-radius:18px; }
        .pill { padding:4px 10px; border-radius:999px; font-weight:600; font-size:12px; }
        .step { display:flex; align-items:center; gap:10px; font-weight:700; color:${C.navy}; }
        .step-dot { width:8px; height:8px; border-radius:999px; background:${C.accent}; box-shadow:0 0 0 4px rgba(37,99,235,.12) }
        .field { border:1px solid ${C.border}; border-radius:12px; padding:10px 12px }
        .field:focus-within { outline:2px solid rgba(37,99,235,.22) }
        .radio-card { border:1px solid ${C.border}; border-radius:14px; padding:12px; background:#fff; transition:all .15s ease }
        .radio-card input { display:none }
        .radio-card.active { border-color:${C.navy}; box-shadow:0 4px 16px rgba(11,31,68,.08); background:linear-gradient(0deg, rgba(11,31,68,.03), rgba(11,31,68,.03)), #fff; }
        .badge-low { background:${C.roseSoft}; color:${C.lowText}; }
        .badge-ok { background:${C.tealSoft}; color:${C.okText}; }
        .muted { color:${C.sub}; font-size:12px }
        .section-hint { background:${C.blueSoft}; border:1px dashed ${C.border}; padding:8px 10px; border-radius:10px; font-size:12px; color:${C.text}; }
        .sum { background:#0b1f44; color:#fff; border-radius:18px; }
        .sum-row { display:flex; align-items:center; justify-content:space-between; padding:6px 0; }
        .btn-primary { background:${C.navy}; color:#fff; border:none; border-radius:12px; padding:12px 16px; font-weight:700 }
        .btn-secondary { background:#fff; color:${C.ink}; border:1px solid ${C.border}; border-radius:12px; padding:12px 16px; font-weight:600 }
      `}</style>

      {/* Header */}
      <div
        className="w-full"
        style={{
          background: `linear-gradient(90deg, ${C.navy} 0%, ${C.navySoft} 100%)`,
          color: "#fff",
        }}
      >
        <div className="so-wrap mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                Create Supply Order
              </h1>
              <p className="text-sm opacity-80 mt-1">
                Follow the three steps below: Material → Supplier → Quantity.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="so-wrap mx-auto px-6 py-6 grid grid-cols-12 gap-6">
        {err && (
          <div
            className="col-span-12 rounded-xl px-4 py-3 text-sm"
            style={{ background: C.roseSoft, border: `1px solid ${C.border}`, color: C.lowText }}
          >
            {err}
          </div>
        )}

        {/* LEFT */}
        <form onSubmit={onSubmit} className="col-span-12 lg:col-span-8 space-y-6">
          {/* Step 1: Material */}
          <section className="panel p-5">
            <div className="step mb-3"><span className="step-dot" /> Step 1 — Choose material</div>

            {!presetMaterialId && (
              <div className="mb-3">
                <label className="block text-sm font-semibold mb-1">Raw material</label>
                <select
                  className="w-full field"
                  value={mat?._id || ""}
                  onChange={(e) => onMaterialChange(e.target.value)}
                >
                  <option value="">— Select material —</option>
                  {materials.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name} {m.brand ? `• ${m.brand}` : ""} ({m.category})
                    </option>
                  ))}
                </select>
                <div className="muted mt-1">
                  Selecting a material auto-fills details and filters suppliers.
                </div>
              </div>
            )}

            {mat && (
              <div
                className="rounded-xl p-4"
                style={{ background: lowStock ? C.roseSoft : C.tealSoft, border: `1px solid ${C.border}` }}
              >
                <div className="grid sm:grid-cols-3 gap-3 text-sm">
                  <Info label="Material ID" value={mat.materialId || "—"} />
                  <Info label="Name" value={mat.name || "—"} />
                  <Info label="Category" value={mat.category || "—"} />
                </div>
                <div className="mt-2 text-sm" style={{ color: C.text }}>
                  Current Qty: <b>{mat.quantity ?? 0}</b> • Reorder Level:{" "}
                  <b>{mat.reorderLevel ?? 0}</b>{" "}
                  <span
                    className={`pill ml-2 ${lowStock ? "badge-low" : "badge-ok"}`}
                  >
                    {lowStock ? "Low" : "OK"}
                  </span>
                  {mat?.uom ? (
                    <span className="pill ml-2" style={{ background: C.blueSoft, color: C.navy }}>
                      {mat.uom}
                    </span>
                  ) : null}
                </div>
              </div>
            )}
          </section>

          {/* Step 2: Supplier */}
          <section className="panel p-5">
            <div className="step mb-3"><span className="step-dot" /> Step 2 — Pick supplier</div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1">Supplier (quick pick)</label>
                <select
                  className="w-full field"
                  disabled={!mat}
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                >
                  <option value="">{!mat ? "Select a material first" : "— Select supplier —"}</option>
                  {suppliers.map((s, idx) => (
                    <option key={s.supplierId} value={s.supplierId}>
                      {s.supplierName}
                      {s.company_name ? ` • ${s.company_name}` : ""}
                      {s.price != null
                        ? ` — ${fmtLKR(s.price)}${mat?.uom ? ` / ${mat.uom}` : ""}${idx === 0 ? " (lowest)" : ""}`
                        : ""}
                    </option>
                  ))}
                </select>
                <p className="muted mt-2 section-hint">
                  Tip: use the cards to compare lead time and min quantity.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">Selected supplier</label>
                <div className="field flex items-center justify-between">
                  <div className="truncate">
                    <div className="font-medium truncate">{selectedSupplier?.supplierName || "—"}</div>
                    <div className="muted truncate">{selectedSupplier?.company_name || "—"}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold">
                      {unitPrice != null ? fmtLKR(unitPrice) : "—"} {mat?.uom ? `/ ${mat.uom}` : ""}
                    </div>
                    <div className="muted">
                      Lead {selectedSupplier?.leadTimeDays ?? "-"}d • Min {selectedSupplier?.minOrderQty ?? "-"}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {mat && suppliers.length > 0 && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {suppliers.map((s, idx) => {
                  const active = supplierId === s.supplierId;
                  const cheapest = idx === 0 && s.price != null;
                  return (
                    <label
                      key={s.supplierId}
                      className={`radio-card ${active ? "active" : ""}`}
                    >
                      <input
                        type="radio"
                        name="supplier"
                        value={s.supplierId}
                        checked={active}
                        onChange={() => setSupplierId(s.supplierId)}
                      />
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium truncate">{s.supplierName}</div>
                          <div className="muted truncate">{s.company_name || "—"}</div>
                        </div>
                        {cheapest && (
                          <span className="pill" style={{ background: C.tealSoft, color: C.okText }}>
                            Lowest
                          </span>
                        )}
                      </div>
                      <div className="mt-2 text-sm" style={{ color: C.text }}>
                        <div className="flex items-center justify-between">
                          <span className="muted">Unit</span>
                          <span className="font-medium">
                            {s.price != null ? fmtLKR(s.price) : "—"}
                            {mat?.uom ? ` / ${mat.uom}` : ""}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[13px] mt-1">
                          <span className="muted">Lead</span>
                          <span>{s.leadTimeDays != null ? `${s.leadTimeDays} day(s)` : "—"}</span>
                        </div>
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="muted">Min qty</span>
                          <span>{s.minOrderQty != null ? s.minOrderQty : "—"}</span>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </section>

          {/* Step 3: Quantity & notes */}
          <section className="panel p-5">
            <div className="step mb-3"><span className="step-dot" /> Step 3 — Quantity & delivery</div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold mb-1">Quantity</label>
                <div className="field flex items-center gap-2">
                  {mat?.uom ? (
                    <span className="pill" style={{ background: C.blueSoft, color: C.navy }}>
                      {mat.uom}
                    </span>
                  ) : null}
                  <input
                    type="number"
                    min="1"
                    className="w-full outline-none"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="e.g. 25"
                  />
                </div>
                {selectedSupplier?.minOrderQty != null &&
                  qtyNum > 0 &&
                  qtyNum < selectedSupplier.minOrderQty && (
                    <div
                      className="mt-2 rounded-lg px-3 py-2 text-xs"
                      style={{
                        background: C.amberSoft,
                        border: `1px solid ${C.border}`,
                        color: "#92400E",
                      }}
                    >
                      Note: supplier’s minimum order qty is{" "}
                      <b>{selectedSupplier.minOrderQty}</b>.
                    </div>
                  )}
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">
                  Need date (optional)
                </label>
                <input
                  type="date"
                  className="w-full field"
                  value={needDate}
                  min={minAllowedDate}                 // HTML-level guard
                  onChange={(e) => setNeedDate(e.target.value)}
                />
                {needDate && needDate < minAllowedDate && (
                  <div className="mt-1 text-xs" style={{ color: C.lowText }}>
                    Date must be on or after <b>{minAllowedDate}</b>
                    {leadDays > 0 ? ` (supplier lead time: ${leadDays} day${leadDays > 1 ? "s" : ""})` : ""}.
                  </div>
                )}
                {!needDate && leadDays > 0 && (
                  <div className="mt-1 text-xs" style={{ color: C.sub }}>
                    Earliest possible date due to supplier lead time: <b>{minAllowedDate}</b>.
                  </div>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold mb-1">
                  Additional note
                </label>
                <textarea
                  rows={3}
                  className="w-full field"
                  placeholder="Any special instructions for supplier?"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>
          </section>

          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy} onClick={onSubmit}>
              {busy ? "Creating…" : "Create order"}
            </button>
            <Link to="/inventory/supply-orders" className="btn-secondary">
              Cancel
            </Link>
          </div>
        </form>

        {/* RIGHT: Summary */}
        <aside className="col-span-12 lg:col-span-4">
          <div className="sum p-5 sticky top-6">
            <h3 className="font-semibold">Order summary</h3>
            <div className="mt-3 text-sm">
              <SumRow label="Material" value={mat?.name || "—"} />
              <SumRow label="Supplier" value={selectedSupplier?.supplierName || "—"} />
              <SumRow
                label="Unit price"
                value={
                  unitPrice != null
                    ? `${fmtLKR(unitPrice)}${mat?.uom ? ` / ${mat.uom}` : ""}`
                    : "—"
                }
              />
              <div className="my-2" style={{ height: 1, background: "rgba(255,255,255,.18)" }} />
              <SumRow label="Quantity" value={qtyNum > 0 ? qtyNum : "—"} />
              <SumRow label="Total" value={totalCost != null ? fmtLKR(totalCost) : "—"} emph />
              <SumRow
                label="Advance (50%)"
                value={advancePayment != null ? fmtLKR(advancePayment) : "—"}
              />
            </div>
            <p className="text-[11px] opacity-80 mt-3">
              You can edit or receive this order later from the Orders list.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ---------- tiny UI helpers ---------- */
function Info({ label, value }) {
  return (
    <div>
      <div className="muted">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
function SumRow({ label, value, emph }) {
  return (
    <div className="sum-row">
      <span style={{ opacity: 0.9 }}>{label}</span>
      <span style={{ fontWeight: emph ? 800 : 600, fontSize: emph ? 18 : 14 }}>
        {value}
      </span>
    </div>
  );
}
