// frontend/src/pages/inventory/SupplyOrderCreate.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  listRawMaterials,
  getRawMaterial,
  suppliersForMaterial,
  createSupplyOrder,
} from "../../services/api";

// LKR currency formatter (adjust if you use a different currency)
const fmtLKR = (n) =>
  typeof n === "number" && isFinite(n)
    ? new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(n)
    : "-";

export default function SupplyOrderCreate() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const presetMaterialId = params.get("material") || ""; // passed from "Place order" button

  // when no preset: we load materials into a dropdown
  const [materials, setMaterials] = useState([]);
  // currently selected material (object)
  const [mat, setMat] = useState(null);

  // suppliers for the selected material
  const [suppliers, setSuppliers] = useState([]);

  // form fields
  const [supplierId, setSupplierId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [needDate, setNeedDate] = useState("");
  const [note, setNote] = useState("");

  // UI
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // helper: sort suppliers by price (ascending; nulls last)
  const sortByCheapest = (arr) =>
    (arr || []).slice().sort((a, b) => {
      const ax = a?.price ?? Number.POSITIVE_INFINITY;
      const bx = b?.price ?? Number.POSITIVE_INFINITY;
      return ax - bx;
    });

  // Load preset material OR materials list
  useEffect(() => {
    (async () => {
      setErr("");
      try {
        if (presetMaterialId) {
         const res = await getRawMaterial(presetMaterialId);
         const m = res?.data?.data ?? res?.data ?? res;  // tolerate both shapes
        setMat(m);
          const s = await suppliersForMaterial(presetMaterialId);
          const sorted = sortByCheapest(s);
          setSuppliers(sorted);

          // auto-select the cheapest supplier (if available)
          if (sorted.length) setSupplierId(sorted[0].supplierId);
        } else {
          // Flow B: start empty, offer material dropdown
           const res = await listRawMaterials();
          const arr = Array.isArray(res) ? res : (res?.data || res?.items || []);
          setMaterials(arr);
        }
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      }
    })();
  }, [presetMaterialId]);

  // when user chooses a material from dropdown
  const onMaterialChange = async (id) => {
    setErr("");
    setMat(null);
    setSuppliers([]);
    setSupplierId("");

    if (!id) return;
    try {
      // find from list for faster display
      const quick = materials.find((x) => x._id === id);
      setMat(quick || null);

      // ensure full record
      if (!quick?.materialId || !quick?.category) {
        const res = await getRawMaterial(id);
        const m = res?.data?.data ?? res?.data ?? res;
        setMat(m);
      }

      const s = await suppliersForMaterial(id);
      const sorted = sortByCheapest(s);
      setSuppliers(sorted);

      // auto-select cheapest when material changes
      if (sorted.length) setSupplierId(sorted[0].supplierId);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    }
  };

  const stockBadge = useMemo(() => {
    if (!mat) return null;
    const low = Number(mat.quantity) <= Number(mat.reorderLevel);
    return (
      <span
        className={`ml-2 text-xs px-2 py-0.5 rounded-full ${
          low ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"
        }`}
      >
        {low ? "Low" : "OK"}
      </span>
    );
  }, [mat]);

  // --- NEW: pricing calculations (recompute whenever supplier or quantity changes)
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
  // --- END NEW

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
      navigate("/inventory/supply-orders");
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold mb-1">Create Supply Order</h1>
      {err && <div className="my-3 text-sm text-red-600">{err}</div>}

      <form onSubmit={onSubmit} className="space-y-5">
        {/* Raw material selector (only shown when NOT preset) */}
        {!presetMaterialId && (
          <div>
            <label className="block text-sm font-medium mb-1">Raw material</label>
            <select
              className="select select-bordered w-full"
              value={mat?._id || ""}
              onChange={(e) => onMaterialChange(e.target.value)}
            >
              <option value="">-- Select material --</option>
              {materials.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name} {m.brand ? `• ${m.brand}` : ""} ({m.category})
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              Choosing a material will auto-fill ID/name/category and filter the supplier list.
            </p>
          </div>
        )}

        {/* Auto-filled, read-only info (shown once a material is known) */}
        {mat && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Material ID</label>
              <input className="input input-bordered w-full" value={mat.materialId || ""} disabled readOnly />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <input className="input input-bordered w-full" value={mat.name || ""} disabled readOnly />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Category</label>
              <input className="input input-bordered w-full" value={mat.category || ""} disabled readOnly />
            </div>

            <div className="md:col-span-3 text-sm text-gray-600">
              Current Qty: <b>{mat.quantity ?? 0}</b> • Reorder Level: <b>{mat.reorderLevel ?? 0}</b> {stockBadge}
            </div>
          </div>
        )}

        {/* Supplier + Quantity */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium mb-1">Supplier</label>
            <select
              className="select select-bordered w-full"
              disabled={!mat}
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
            >
              <option value="">{!mat ? "Select a material first" : "-- Select supplier --"}</option>
              {suppliers.map((s, idx) => (
                <option key={s.supplierId} value={s.supplierId}>
                  {s.supplierName}
                  {s.company_name ? ` • ${s.company_name}` : ""}
                  {s.price != null
                    ? ` — ${fmtLKR(s.price)}${mat?.uom ? ` / ${mat.uom}` : ""}${
                        idx === 0 ? " (lowest)" : ""
                      }`
                    : ""}
                </option>
              ))}
            </select>

            {/* Mini comparison table (optional but handy) */}
            {mat && suppliers.length > 0 && (
              <div className="mt-3 border rounded overflow-auto">
                <table className="min-w-full text-xs">
                  <thead className="bg-gray-50">
                    <tr className="text-left">
                      <th className="px-3 py-2">Supplier</th>
                      <th className="px-3 py-2">Unit price</th>
                      <th className="px-3 py-2">Lead time</th>
                      <th className="px-3 py-2">Min order</th>
                      <th className="px-3 py-2">Pick</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suppliers.map((s, idx) => {
                      const cheapest = idx === 0 && s.price != null;
                      return (
                        <tr key={s.supplierId} className={cheapest ? "bg-green-50" : ""}>
                          <td className="px-3 py-2">
                            <div className="font-medium">{s.supplierName}</div>
                            <div className="text-[11px] text-gray-500">{s.company_name || "-"}</div>
                          </td>
                          <td className="px-3 py-2">
                            {s.price != null ? `${fmtLKR(s.price)}${mat?.uom ? ` / ${mat.uom}` : ""}` : "-"}
                            {cheapest ? (
                              <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                                Lowest
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-2">{s.leadTimeDays != null ? `${s.leadTimeDays} day(s)` : "-"}</td>
                          <td className="px-3 py-2">{s.minOrderQty != null ? s.minOrderQty : "-"}</td>
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              className={`btn btn-xs ${supplierId === s.supplierId ? "btn-primary" : ""}`}
                              onClick={() => setSupplierId(s.supplierId)}
                            >
                              {supplierId === s.supplierId ? "Selected" : "Choose"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Quantity</label>
            <input
              type="number"
              min="1"
              className="input input-bordered w-full"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="e.g. 25"
            />
            {/* NEW: pricing summary under quantity */}
            <div className="mt-3 text-sm bg-gray-50 rounded p-3">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Unit price</span>
                <span className="font-medium">
                  {unitPrice != null ? fmtLKR(unitPrice) : "-"}
                  {mat?.uom ? ` / ${mat.uom}` : ""}
                </span>
              </div>
              <div className="flex items-center justify-between mt-1">
                <span className="text-gray-600">Total cost</span>
                <span className="font-semibold">{totalCost != null ? fmtLKR(totalCost) : "-"}</span>
              </div>
              <div className="flex items-center justify-between mt-1">
                <span className="text-gray-600">Advance (50%)</span>
                <span className="font-semibold">{advancePayment != null ? fmtLKR(advancePayment) : "-"}</span>
              </div>
              {selectedSupplier?.minOrderQty != null && qtyNum > 0 && qtyNum < selectedSupplier.minOrderQty && (
                <div className="mt-2 text-xs text-amber-700">
                  Note: supplier’s minimum order qty is {selectedSupplier.minOrderQty}.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Need date + Note */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium mb-1">Need date (optional)</label>
            <input
              type="date"
              className="input input-bordered w-full"
              value={needDate}
              onChange={(e) => setNeedDate(e.target.value)}
            />
          </div>
          <div />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Additional note</label>
          <textarea
            className="textarea textarea-bordered w-full"
            rows={3}
            placeholder="Any special instructions to supplier?"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="flex gap-3">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Creating…" : "Create order"}
          </button>
          <Link className="btn btn-ghost" to="/inventory/supply-orders">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
