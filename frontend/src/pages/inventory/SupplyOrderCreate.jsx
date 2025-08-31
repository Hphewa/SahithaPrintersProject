// frontend/src/pages/inventory/SupplyOrderCreate.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  listRawMaterials,
  getRawMaterial,
  suppliersForMaterial,
  createSupplyOrder,
} from "../../services/api";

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

  // Load preset material OR materials list
  useEffect(() => {
    (async () => {
      setErr("");
      try {
        if (presetMaterialId) {
          // Flow A: we know material id -> fetch it and lock fields
          const res = await getRawMaterial(presetMaterialId);
          const m = res?.data || res;
          setMat(m);

          const s = await suppliersForMaterial(presetMaterialId);
          setSuppliers(s || []);
        } else {
          // Flow B: start empty, offer material dropdown
          const res = await listRawMaterials();
          setMaterials(res?.data || []);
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

      // in case list didn’t include all fields, fetch full record
      if (!quick?.materialId || !quick?.category) {
        const res = await getRawMaterial(id);
        const m = res?.data || res;
        setMat(m);
      }

      const s = await suppliersForMaterial(id);
      setSuppliers(s || []);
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
      {err && (
        <div className="my-3 text-sm text-red-600">
          {err}
        </div>
      )}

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
              <input
                className="input input-bordered w-full"
                value={mat.materialId || ""}
                disabled
                readOnly
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <input
                className="input input-bordered w-full"
                value={mat.name || ""}
                disabled
                readOnly
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Category</label>
              <input
                className="input input-bordered w-full"
                value={mat.category || ""}
                disabled
                readOnly
              />
            </div>

            <div className="md:col-span-3 text-sm text-gray-600">
              Current Qty: <b>{mat.quantity ?? 0}</b> • Reorder Level:{" "}
              <b>{mat.reorderLevel ?? 0}</b> {stockBadge}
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
              {suppliers.map((s) => (
                <option key={s.supplierId} value={s.supplierId}>
                  {s.supplierName} {s.company_name ? `• ${s.company_name}` : ""}
                </option>
              ))}
            </select>
            {mat && suppliers.length === 0 && (
              <p className="mt-1 text-xs text-red-600">
                No suppliers linked to this material. Link a supplier first.
              </p>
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
