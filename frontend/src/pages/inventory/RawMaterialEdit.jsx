// frontend/src/pages/inventory/RawMaterialEdit.jsx
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getRawMaterial, updateRawMaterial } from "../../services/api";

const CATEGORY = ["Paper", "Board", "Ink", "Finishing Materials", "Other"];
const UOM = [
  "Sheets",
  "Reams",
  "Liters",
  "Milliliters",
  "Kilograms",
  "Packs",
  "Rolls",
];

export default function RawMaterialEdit() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);

  const [form, setForm] = useState({
    name: "",
    category: "",
    description: "",
    uom: "",
    quantity: "",
    reorderLevel: "",
    brand: "",
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await getRawMaterial(id);
        // Accept any of these shapes:
        // A) { ok, data: doc }       (axios data already unwrapped by the API helper)
        // B) axios response object   (res.data is { ok, data })
        // C) plain doc
        const doc =
          res?.data?.data ?? // B
          res?.data ?? // C (if API returned doc directly from axios)
          res?.item ?? // any other helper’s naming
          res?.data?.item ?? // variant
          res; // A

        if (!doc || !doc._id) throw new Error("Not found");

        setForm({
          name: doc.name || "",
          category: doc.category || "",
          description: doc.description || "",
          uom: doc.uom || "",
          quantity: doc.quantity ?? "",
          reorderLevel: doc.reorderLevel ?? "",
          brand: doc.brand || "",
        });
      } catch (e) {
        alert(e?.response?.data?.message || e.message);
        navigate("/inventory/raw-materials", { replace: true });
      } finally {
        setLoading(false);
      }
    })();
  }, [id, navigate]);

  const handle = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  const validate = () => {
    const errs = [];
    if (!form.name || form.name.trim().length < 2)
      errs.push("Material name must be at least 2 characters.");
    if (!form.category) errs.push("Category is required.");
    if (!form.uom) errs.push("Unit of measurement is required.");
    const q = String(form.quantity).trim();
    const ro = String(form.reorderLevel).trim();
    if (q === "" || isNaN(q)) errs.push("Quantity must be a number.");
    else if (Number(q) < 0) errs.push("Quantity cannot be negative.");
    if (ro === "" || isNaN(ro)) errs.push("Reorder level must be a number.");
    else if (Number(ro) < 0) errs.push("Reorder level cannot be negative.");
    return errs;
  };

  const submit = async (e) => {
    e.preventDefault();
    const v = validate();
    setErrors(v);
    if (v.length) return;

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        description: form.description.trim(),
        uom: form.uom,
        quantity: Number(form.quantity),
        reorderLevel: Number(form.reorderLevel),
        brand: form.brand.trim(),
      };
      const res = await updateRawMaterial(id, payload);
      const ok =
        res?.ok ??
        res?.data?.ok ??
        (typeof res === "object" && !!res.data && res.status === 200);
      if (ok) {
        alert("Raw material updated");
        navigate("/inventory/raw-materials");
      } else {
        setErrors(
          res?.errors ||
            res?.data?.errors || [
              res?.message || res?.data?.message || "Failed to update",
            ]
        );
      }
    } catch (err) {
      const server = err?.response?.data;
      // If backend sent 409 because we'd be negative
      if (err?.response?.status === 409) {
        setErrors([server?.message || "Quantity cannot be negative."]);
      } else {
        setErrors(server?.errors ?? [server?.message ?? err.message]);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="max-w-3xl mx-auto p-4">Loading…</div>;

  const quantityIsNegative = Number(form.quantity) < 0;

  return (
    <div className="max-w-3xl mx-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Edit Raw Material</h1>
        <Link to="/inventory/raw-materials" className="text-sm underline">
          Back to list
        </Link>
      </div>

      {errors.length > 0 && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded mb-4">
          <ul className="list-disc pl-5 space-y-1">
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={submit} className="grid grid-cols-1 gap-4">
        <div>
          <label className="block text-sm mb-1">Material Name *</label>
          <input
            name="name"
            value={form.name}
            onChange={handle}
            className="w-full border rounded p-2"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm mb-1">Category *</label>
            <select
              name="category"
              value={form.category}
              onChange={handle}
              className="w-full border rounded p-2"
            >
              <option value="">-- select --</option>
              {CATEGORY.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm mb-1">Unit of Measurement *</label>
            <select
              name="uom"
              value={form.uom}
              onChange={handle}
              className="w-full border rounded p-2"
            >
              <option value="">-- select --</option>
              {UOM.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm mb-1">Description</label>
          <textarea
            name="description"
            value={form.description}
            onChange={handle}
            className="w-full border rounded p-2"
            rows={3}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm mb-1">Quantity *</label>
            <input
              type="number"
              step="any"
              name="quantity"
              value={form.quantity}
              onChange={handle}
              className={`w-full border rounded p-2 ${
                quantityIsNegative ? "border-red-400 bg-red-50" : ""
              }`}
            />
            {quantityIsNegative && (
              <div className="text-xs text-red-600 mt-1">
                Quantity cannot be negative.
              </div>
            )}
          </div>
          <div>
            <label className="block text-sm mb-1">Reorder Level *</label>
            <input
              type="number"
              step="any"
              min="0"
              name="reorderLevel"
              value={form.reorderLevel}
              onChange={handle}
              className="w-full border rounded p-2"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm mb-1">Brand</label>
          <input
            name="brand"
            value={form.brand}
            onChange={handle}
            className="w-full border rounded p-2"
          />
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={saving || quantityIsNegative}
            className="btn btn-primary px-4 py-2 rounded"
            title={quantityIsNegative ? "Fix errors before saving" : ""}
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
          <Link to="/inventory/raw-materials" className="btn px-4 py-2 rounded">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
