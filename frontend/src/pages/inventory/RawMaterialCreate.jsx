// frontend/src/pages/inventory/RawMaterialCreate.jsx
import { useState, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { createRawMaterial } from "../../services/api";

/* ---------- Brand + constants ----------- */
const NAVY = "#0B2A6B";
const CATEGORY = ["Paper", "Board", "Ink", "Finishing Materials", "Other"];
const UOM = ["Sheets", "Reams", "Liters", "Milliliters", "Can", "Packs", "Rolls"];

/* ---------- Small icons (no extra deps) ----------- */
const IconBack = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <path strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
  </svg>
);
const IconInfo = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <circle cx="12" cy="12" r="9" strokeWidth="1.6" />
    <path d="M12 8h.01M11 12h1v4h1" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
const IconCube = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <path strokeWidth="1.6" d="M12 2l9 5-9 5-9-5 9-5z" />
    <path strokeWidth="1.6" d="M3 7v10l9 5 9-5V7" />
  </svg>
);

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
  const [errors, setErrors] = useState([]); // ✅ plain JS

  const handle = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  const isNum = (s) => s !== "" && !isNaN(s) && Number(s) >= 0;

  const fieldErrors = useMemo(() => {
    const fe = {};
    if (!form.name || form.name.trim().length < 2) fe.name = "Material name must be at least 2 characters.";
    if (!form.category) fe.category = "Category is required.";
    if (!form.uom) fe.uom = "Unit of measurement is required.";
    if (!isNum(String(form.quantity).trim())) fe.quantity = "Quantity must be a number ≥ 0.";
    if (!isNum(String(form.reorderLevel).trim())) fe.reorderLevel = "Reorder level must be a number ≥ 0.";
    return fe;
  }, [form]);

  const validate = () => Object.values(fieldErrors);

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
      const res = await createRawMaterial(payload);
      if (res?.ok) {
        alert(`Added: ${res.data.materialId} – ${res.data.name}`);
        navigate("/inventory/raw-materials");
      } else {
        setErrors(res?.errors || [res?.message || "Failed to add material"]);
      }
    } catch (err) {
      const server = err?.response?.data;
      setErrors(server?.errors ?? [server?.message ?? err.message]);
    } finally {
      setSaving(false);
    }
  };

  const uomBadge = form.uom ? form.uom : "—";

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6">
      {/* Page header */}
      <div className="flex items-center justify-between mb-4 sm:mb-6">
        <div className="flex items-center gap-3">
          <Link
            to="/inventory/raw-materials"
            className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900"
          >
            <IconBack className="w-4 h-4" />
            Back to list
          </Link>
          <span
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-sm"
            style={{ background: "#ECF3FF", color: NAVY }}
          >
            <IconCube className="w-4 h-4" />
            Add Raw Material
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs text-gray-500">
          <IconInfo className="w-4 h-4" />
          Required fields are marked with <span className="text-pink-600">*</span>
        </div>
      </div>

      {/* Form card */}
      <div className="rounded-2xl border border-gray-200 shadow-sm overflow-hidden bg-white">
        <div className="h-2" style={{ background: `linear-gradient(90deg, ${NAVY}, #4F46E5)` }} />

        <form onSubmit={submit} className="p-4 sm:p-6 grid grid-cols-1 gap-6">
          {errors.length > 0 && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg">
              <ul className="list-disc pl-5 space-y-1">
                {errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Basics */}
          <section>
            <h2 className="text-sm font-semibold text-gray-700 mb-3">Basics</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm mb-1">
                  Material Name <span className="text-pink-600">*</span>
                </label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handle}
                  className={`w-full border rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0B2A6B] focus:border-[#0B2A6B] ${
                    fieldErrors.name ? "border-red-300" : "border-gray-300"
                  }`}
                  placeholder="e.g., Glossy Paper A4 / Cyan Ink"
                />
                {fieldErrors.name && <p className="text-xs text-red-600 mt-1">{fieldErrors.name}</p>}
              </div>

              <div>
                <label className="block text-sm mb-1">
                  Category <span className="text-pink-600">*</span>
                </label>
                <select
                  name="category"
                  value={form.category}
                  onChange={handle}
                  className={`w-full border rounded-lg px-3 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2A6B] ${
                    fieldErrors.category ? "border-red-300" : "border-gray-300"
                  }`}
                >
                  <option value="">-- select --</option>
                  {CATEGORY.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {fieldErrors.category && <p className="text-xs text-red-600 mt-1">{fieldErrors.category}</p>}
              </div>

              <div>
                <label className="block text-sm mb-1">
                  Unit of Measurement <span className="text-pink-600">*</span>
                </label>
                <select
                  name="uom"
                  value={form.uom}
                  onChange={handle}
                  className={`w-full border rounded-lg px-3 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2A6B] ${
                    fieldErrors.uom ? "border-red-300" : "border-gray-300"
                  }`}
                >
                  <option value="">-- select --</option>
                  {UOM.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
                {fieldErrors.uom && <p className="text-xs text-red-600 mt-1">{fieldErrors.uom}</p>}
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm mb-1">Brand</label>
                <input
                  name="brand"
                  value={form.brand}
                  onChange={handle}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0B2A6B]"
                  placeholder="e.g., Double A / Epson / HP"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm mb-1">Description</label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handle}
                  rows={3}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0B2A6B]"
                  placeholder="Optional notes"
                />
              </div>
            </div>
          </section>

          {/* Stock & Threshold */}
          <section>
            <h2 className="text-sm font-semibold text-gray-700 mb-3">Stock & Threshold</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="relative">
                <label className="block text-sm mb-1">
                  Quantity <span className="text-pink-600">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  name="quantity"
                  value={form.quantity}
                  onChange={handle}
                  className={`w-full border rounded-lg px-3 py-2.5 pr-20 focus:outline-none focus:ring-2 focus:ring-[#0B2A6B] ${
                    fieldErrors.quantity ? "border-red-300" : "border-gray-300"
                  }`}
                />
                <span className="absolute right-2 top-[34px] text-xs px-2 py-1 bg-gray-100 border border-gray-200 rounded-md">
                  {form.uom || "—"}
                </span>
                {fieldErrors.quantity && <p className="text-xs text-red-600 mt-1">{fieldErrors.quantity}</p>}
              </div>

              <div className="relative">
                <label className="block text-sm mb-1">
                  Reorder Level <span className="text-pink-600">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  name="reorderLevel"
                  value={form.reorderLevel}
                  onChange={handle}
                  className={`w-full border rounded-lg px-3 py-2.5 pr-20 focus:outline-none focus:ring-2 focus:ring-[#0B2A6B] ${
                    fieldErrors.reorderLevel ? "border-red-300" : "border-gray-300"
                  }`}
                />
                <span className="absolute right-2 top-[34px] text-xs px-2 py-1 bg-gray-100 border border-gray-200 rounded-md">
                  {form.uom || "—"}
                </span>
                {fieldErrors.reorderLevel && <p className="text-xs text-red-600 mt-1">{fieldErrors.reorderLevel}</p>}
                <p className="text-xs text-gray-500 mt-1">
                  You’ll get a low-stock alert when quantity ≤ reorder level.
                </p>
              </div>
            </div>
          </section>

          <div className="h-px bg-gray-100" />
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:justify-between">
            <div className="text-xs text-gray-500 flex items-center gap-1">
              <IconInfo className="w-4 h-4" />
              Double-check UoM before saving (affects graphs & reports).
            </div>

            <div className="flex gap-3">
              <Link
                to="/inventory/raw-materials"
                className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-lg text-white shadow-sm transition disabled:opacity-60"
                style={{ background: `linear-gradient(90deg, ${NAVY}, #1D4ED8)` }}
              >
                {saving ? "Saving..." : "Add Material"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
