import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { createRawMaterial } from "../../services/api";

const CATEGORY = ["Paper", "Board", "Ink", "Finishing Materials", "Other"];
const UOM = ["Sheets", "Reams", "Liters", "Milliliters", "Kilograms", "Packs", "Rolls"];

export default function RawMaterialCreate() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    category: "",
    description: "",
    uom: "",
    quantity: "",
    reorderLevel: "",
    brand: "",
  });

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);

  const handle = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  const validate = () => {
    const errs = [];
    if (!form.name || form.name.trim().length < 2) errs.push("Material name must be at least 2 characters.");
    if (!form.category) errs.push("Category is required.");
    if (!form.uom) errs.push("Unit of measurement is required.");
    const isNum = (s) => s !== "" && !isNaN(s) && Number(s) >= 0;
    if (!isNum(String(form.quantity).trim())) errs.push("Quantity must be a number ≥ 0.");
    if (!isNum(String(form.reorderLevel).trim())) errs.push("Reorder level must be a number ≥ 0.");
    return errs;
  };

  const submit = async (e) => {
    e.preventDefault();
    const v = validate();
    setErrors(v);
    if (v.length) return;

    setSaving(true);
    try {
      // Backend reads createdBy from JWT; do NOT send it here
      const payload = {
        name: form.name.trim(),
        category: form.category,
        description: form.description.trim(),
        uom: form.uom,
        quantity: Number(form.quantity),
        reorderLevel: Number(form.reorderLevel),
        brand: form.brand.trim(),
      };

      const res = await createRawMaterial(payload);
      if (res.ok) {
        alert(`Added: ${res.data.materialId} – ${res.data.name}`);
        navigate("/inventory/raw-materials");
      } else {
        setErrors(res.errors || [res.message || "Failed to add material"]);
      }
    } catch (err) {
      // ✅ Proper error surfacing from server (400/401/etc.)
      const server = err?.response?.data;
      setErrors(server?.errors ?? [server?.message ?? err.message]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Add Raw Material</h1>
        <Link to="/inventory/raw-materials" className="text-sm underline">Back to list</Link>
      </div>

      {errors.length > 0 && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded mb-4">
          <ul className="list-disc pl-5 space-y-1">
            {errors.map((e, i) => <li key={i}>{e}</li>)}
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
            placeholder="Glossy Paper A4 / Cyan Ink"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm mb-1">Category *</label>
            <select name="category" value={form.category} onChange={handle} className="w-full border rounded p-2">
              <option value="">-- select --</option>
              {CATEGORY.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm mb-1">Unit of Measurement *</label>
            <select name="uom" value={form.uom} onChange={handle} className="w-full border rounded p-2">
              <option value="">-- select --</option>
              {UOM.map((u) => <option key={u} value={u}>{u}</option>)}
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
            placeholder="Optional notes"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm mb-1">Quantity *</label>
            <input
              type="number"
              step="any"
              min="0"
              name="quantity"
              value={form.quantity}
              onChange={handle}
              className="w-full border rounded p-2"
            />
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
            placeholder="Double A / Epson / HP"
          />
        </div>

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={saving} className="btn btn-primary px-4 py-2 rounded">
            {saving ? "Saving..." : "Add Material"}
          </button>
          <Link to="/inventory/raw-materials" className="btn px-4 py-2 rounded">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
