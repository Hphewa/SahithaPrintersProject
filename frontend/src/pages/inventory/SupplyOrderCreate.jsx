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

/* ---------- Theme tokens ---------- */
const THEME = {
  bgSoft: "#F3F5F8",
  navy: "#0B1F44",
  navySoft: "#102a5c",
  border: "#E9EDF1",
  ok: { bg: "#ECFDF5", text: "#065F46" },
  low: { bg: "#FEF2F2", text: "#991B1B" },
};

const fmtLKR = (n) =>
  typeof n === "number" && isFinite(n)
    ? new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(n)
    : "-";

export default function SupplyOrderCreate() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  // When coming from low-stock alert
  const presetMaterialId = params.get("material") || "";
  const presetQty = params.get("qty") || "";
  const alertId = params.get("alert") || "";

  const [materials, setMaterials] = useState([]);
  const [mat, setMat] = useState(null);

  const [suppliers, setSuppliers] = useState([]);
  const [supplierId, setSupplierId] = useState("");

  const [quantity, setQuantity] = useState("");
  const [needDate, setNeedDate] = useState("");
  const [note, setNote] = useState("");

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const sortByCheapest = (arr) =>
    (arr || [])
      .slice()
      .sort((a, b) => (a?.price ?? Number.POSITIVE_INFINITY) - (b?.price ?? Number.POSITIVE_INFINITY));

  /* ---------- Load initial data ---------- */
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

      // ensure we have full fields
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

  /* ---------- Derived values ---------- */
  const stockBadge = useMemo(() => {
    if (!mat) return null;
    const low = Number(mat.quantity) <= Number(mat.reorderLevel);
    const c = low ? THEME.low : THEME.ok;
    return (
      <span
        className="ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold"
        style={{ background: c.bg, color: c.text }}
      >
        {low ? "Low" : "OK"}
      </span>
    );
  }, [mat]);

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.supplierId === supplierId) || null,
    [suppliers, supplierId]
  );

  const unitPrice = selectedSupplier?.price ?? null;
  const qtyNum = useMemo(() => {
    const n = Number(quantity);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [quantity]);

  const totalCost = unitPrice != null ? qtyNum * unitPrice : null;
  const advancePayment = totalCost != null ? totalCost / 2 : null;

  /* ---------- Submit ---------- */
  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");

    if (!mat?._id) return setErr("Please select a raw material.");
    if (!supplierId) return setErr("Please select a supplier.");
    const qty = Number(quantity);
    if (!qty || qty < 1) return setErr("Quantity must be at least 1.");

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
    <div style={{ background: THEME.bgSoft, minHeight: "100vh" }}>
      {/* Page styles just for this view */}
      <style>{`
        .soc input.no-spin[type="number"]::-webkit-outer-spin-button,
        .soc input.no-spin[type="number"]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        .soc input.no-spin[type="number"] { -moz-appearance: textfield; }

        .soc .card { background:#fff; border:1px solid ${THEME.border}; border-radius:18px; }
        .soc .pill { border:1px solid ${THEME.border}; background:#fff; border-radius:12px; padding:6px 10px; }

        /* input adornments */
        .soc .adorn-wrap { position:relative; }
        .soc .adorn {
          position:absolute; top:50%; transform:translateY(-50%);
          border:1px solid ${THEME.border}; background:${THEME.bgSoft};
          border-radius:8px; font-size:12px; font-weight:600; padding:3px 8px; line-height:1;
        }
        /* place chip on the RIGHT so the numbers never fight it */
        .soc .adorn-right { right:10px; }
        .soc .adorn-wrap.input-right input { padding-right:76px; }

        /* lock input height + line-height for perfect vertical centering */
        .soc .input-fixed {
          height:42px; line-height:42px;
        }
      `}</style>

      {/* Header */}
      <div
        className="w-full"
        style={{
          background: `linear-gradient(90deg, ${THEME.navy} 0%, ${THEME.navySoft} 100%)`,
          color: "#fff",
        }}
      >
        <div className="mx-auto px-6 py-6" style={{ width: "98vw", maxWidth: 1200 }}>
          <h1 className="text-2xl font-semibold tracking-tight">Create Supply Order</h1>
          <p className="text-sm opacity-80 mt-1">Choose the material, pick a supplier, confirm the totals.</p>
        </div>
      </div>

      {/* Content */}
      <div className="soc mx-auto px-6 py-6" style={{ width: "98vw", maxWidth: 1200 }}>
        {err && (
          <div
            className="mb-4 rounded-lg px-4 py-3 text-sm"
            style={{ background: "#fff1f2", border: "1px solid #fecdd3", color: "#881337" }}
          >
            {err}
          </div>
        )}

        <form onSubmit={onSubmit} className="grid grid-cols-12 gap-6">
          {/* LEFT column */}
          <section className="col-span-12 lg:col-span-8 card p-5">
            {/* Step 1: material */}
            {!presetMaterialId && (
              <div className="mb-4">
                <div className="flex items-center justify-between gap-3 mb-1">
                  <label className="text-sm font-semibold">Raw material</label>
                  {materials.length > 0 && (
                    <span className="text-xs text-gray-500">{materials.length} options</span>
                  )}
                </div>
                <select
                  className="w-full rounded-xl px-3 py-2 border focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                  style={{ borderColor: THEME.border }}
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
                <p className="mt-1 text-xs text-gray-500">
                  Selecting a material auto-fills details and filters suppliers.
                </p>
              </div>
            )}

            {mat && (
              <div className="mb-5">
                <div
                  className="rounded-xl p-3"
                  style={{ background: THEME.bgSoft, border: `1px solid ${THEME.border}` }}
                >
                  <div className="grid sm:grid-cols-3 gap-3 text-sm">
                    <InfoItem label="Material ID" value={mat.materialId || "—"} />
                    <InfoItem label="Name" value={mat.name || "—"} />
                    <InfoItem label="Category" value={mat.category || "—"} />
                  </div>
                  <div className="mt-2 text-sm text-gray-600">
                    Current Qty: <b>{mat.quantity ?? 0}</b> • Reorder Level: <b>{mat.reorderLevel ?? 0}</b>
                    {stockBadge}
                    {mat?.uom ? <span className="ml-2 text-xs pill">{mat.uom}</span> : null}
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: supplier + quantity */}
            <div className="grid md:grid-cols-2 gap-4">
              {/* Supplier picker */}
              <div>
                <label className="block text-sm font-semibold mb-1">Supplier</label>
                <select
                  className="w-full rounded-xl px-3 py-2 border focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                  style={{ borderColor: THEME.border }}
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

                {/* Supplier cards */}
                {mat && suppliers.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {suppliers.map((s, idx) => {
                      const cheapest = idx === 0 && s.price != null;
                      const selected = supplierId === s.supplierId;
                      return (
                        <div
                          key={s.supplierId}
                          className="rounded-xl p-3 transition"
                          style={{
                            background: selected ? "rgba(11,31,68,0.04)" : "#fff",
                            border: `1px solid ${selected ? "rgba(11,31,68,0.35)" : THEME.border}`,
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-medium truncate">{s.supplierName}</div>
                              <div className="text-xs text-gray-500 truncate">{s.company_name || "—"}</div>
                            </div>
                            {cheapest && (
                              <span
                                className="text-[10px] px-2 py-0.5 rounded-full"
                                style={{ background: "#DCFCE7", color: "#166534" }}
                              >
                                Lowest
                              </span>
                            )}
                          </div>
                          <div className="mt-2 text-sm">
                            <div className="flex items-center justify-between">
                              <span className="text-gray-600">Unit</span>
                              <span className="font-medium">
                                {s.price != null ? fmtLKR(s.price) : "-"}
                                {mat?.uom ? ` / ${mat.uom}` : ""}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[13px] mt-1">
                              <span className="text-gray-600">Lead</span>
                              <span>{s.leadTimeDays != null ? `${s.leadTimeDays} day(s)` : "-"}</span>
                            </div>
                            <div className="flex items-center justify-between text-[13px]">
                              <span className="text-gray-600">Min qty</span>
                              <span>{s.minOrderQty != null ? s.minOrderQty : "-"}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="mt-2 w-full rounded-lg px-3 py-1.5 text-sm font-medium"
                            style={{
                              background: selected ? THEME.navy : "#fff",
                              color: selected ? "#fff" : "#111827",
                              border: `1px solid ${selected ? THEME.navy : THEME.border}`,
                            }}
                            onClick={() => setSupplierId(s.supplierId)}
                          >
                            {selected ? "Selected" : "Choose"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Quantity + dates & notes */}
              <div>
                <label className="block text-sm font-semibold mb-1">Quantity</label>

                {/* RIGHT adornment keeps numbers nicely centered/clear */}
                <div className="adorn-wrap input-right">
                  {mat?.uom ? <div className="adorn adorn-right">{mat.uom}</div> : null}
                  <input
                    type="number"
                    min="1"
                    inputMode="numeric"
                    className="input-fixed w-full rounded-xl px-3 border no-spin focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                    style={{ borderColor: THEME.border }}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="e.g. 25"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="block text-sm font-semibold mb-1">Need date (optional)</label>
                    <input
                      type="date"
                      className="w-full rounded-xl px-3 py-2 border focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                      style={{ borderColor: THEME.border }}
                      value={needDate}
                      onChange={(e) => setNeedDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold mb-1">Additional note</label>
                    <textarea
                      rows={3}
                      className="w-full rounded-xl px-3 py-2 border focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                      style={{ borderColor: THEME.border }}
                      placeholder="Any special instructions to supplier?"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </div>
                </div>

                {selectedSupplier?.minOrderQty != null &&
                  qtyNum > 0 &&
                  qtyNum < selectedSupplier.minOrderQty && (
                    <div
                      className="mt-2 text-xs px-3 py-2 rounded-lg"
                      style={{ background: "#FFFBEB", border: "1px solid #FDE68A", color: "#92400E" }}
                    >
                      Note: supplier’s minimum order qty is <b>{selectedSupplier.minOrderQty}</b>.
                    </div>
                  )}
              </div>
            </div>
          </section>

            {/* RIGHT column (sticky summary) */}
            <aside className="col-span-12 lg:col-span-4">
              <div className="card p-5 sticky top-6">
                <h3 className="font-semibold">Order summary</h3>
                <div className="mt-3 space-y-2 text-sm">
                  <SumRow label="Material" value={mat?.name || "—"} />
                  <SumRow label="Supplier" value={selectedSupplier?.supplierName || "—"} />
                  <SumRow
                    label="Unit price"
                    value={unitPrice != null ? `${fmtLKR(unitPrice)}${mat?.uom ? ` / ${mat.uom}` : ""}` : "—"}
                  />
                  <div className="h-px" style={{ background: THEME.border }} />
                  <SumRow label="Quantity" value={qtyNum > 0 ? qtyNum : "—"} />
                  <SumRow label="Total" value={totalCost != null ? fmtLKR(totalCost) : "—"} emph />
                  <SumRow label="Advance (50%)" value={advancePayment != null ? fmtLKR(advancePayment) : "—"} />
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    className="w-full rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-60"
                    style={{ background: THEME.navy, color: "#fff" }}
                    disabled={busy}
                    onClick={onSubmit}
                  >
                    {busy ? "Creating…" : "Create order"}
                  </button>
                  <Link
                    to="/inventory/supply-orders"
                    className="rounded-xl px-4 py-2.5 text-sm"
                    style={{ border: `1px solid ${THEME.border}`, background: "#fff" }}
                  >
                    Cancel
                  </Link>
                </div>
                <p className="text-[11px] text-gray-500 mt-2">
                  You can edit or receive this order later from the Orders list.
                </p>
              </div>
            </aside>
        </form>
      </div>
    </div>
  );
}

/* ---------- tiny presentational helpers ---------- */
function InfoItem({ label, value }) {
  return (
    <div>
      <div className="text-gray-500 text-xs">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
function SumRow({ label, value, emph }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-gray-600">{label}</span>
      <span className={emph ? "font-semibold text-lg" : "font-medium"}>{value}</span>
    </div>
  );
}
