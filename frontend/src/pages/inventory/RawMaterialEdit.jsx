// frontend/src/pages/inventory/RawMaterialEdit.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getRawMaterial, updateRawMaterial } from "../../services/api";

/* ===== Brand ===== */
const NAVY  = "#0B2A6B";
const CLOUD = "#F3F5F8";
const WHITE = "#FFFFFF";

/* ===== Options ===== */
const CATEGORY = ["Paper", "Board", "Ink", "Finishing Materials", "Other"];
const UOM = ["Sheets", "Reams", "Liters", "Milliliters", "Kilograms", "Packs", "Rolls"];

/* ===== Small UI bits ===== */
const Section = ({ title, accent = NAVY, children }) => (
  <div className="rounded-2xl shadow-sm border border-gray-200 overflow-hidden bg-white">
    <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${accent}, ${NAVY})` }} />
    <div className="p-4 md:p-5">
      {title && <h2 className="font-semibold text-gray-800 mb-3">{title}</h2>}
      {children}
    </div>
  </div>
);

const Label = ({ children }) => (
  <span className="block text-sm text-gray-700 mb-1">{children}</span>
);

const Input = ({ className = "", ...props }) => (
  <input
    {...props}
    className={`w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#0B2A6B] focus:border-[#0B2A6B] ${className}`}
  />
);

const Select = ({ className = "", children, ...props }) => (
  <select
    {...props}
    className={`w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#0B2A6B] focus:border-[#0B2A6B] ${className}`}
  >
    {children}
  </select>
);

const Textarea = ({ className = "", ...props }) => (
  <textarea
    {...props}
    className={`w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:ring-2 focus:ring-[#0B2A6B] focus:border-[#0B2A6B] ${className}`}
  />
);

const BtnPrimary = ({ children, className = "", ...props }) => (
  <button
    {...props}
    className={`px-5 py-2.5 rounded-lg text-white shadow-sm transition disabled:opacity-60 ${className}`}
    style={{ background: NAVY }}
    onMouseEnter={(e) => (e.currentTarget.style.background = "#0a235d")}
    onMouseLeave={(e) => (e.currentTarget.style.background = NAVY)}
  >
    {children}
  </button>
);

const BtnGhost = ({ children, className = "", ...props }) => (
  <button
    {...props}
    className={`px-5 py-2.5 rounded-lg border transition ${className}`}
    style={{ color: NAVY, borderColor: NAVY, background: WHITE }}
    onMouseEnter={(e) => (e.currentTarget.style.background = CLOUD)}
    onMouseLeave={(e) => (e.currentTarget.style.background = WHITE)}
  >
    {children}
  </button>
);

export default function RawMaterialEdit() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // server/global error list (incl. validation list from submit)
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

  /* ---------- Load existing ---------- */
  useEffect(() => {
    (async () => {
      try {
        const res = await getRawMaterial(id);
        const doc =
          res?.data?.data ??
          res?.data ??
          res?.item ??
          res?.data?.item ??
          res;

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

  /* ---------- Local helpers ---------- */
  const handle = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };
  const trimOnBlur = (e) => {
    const { name, value } = e.target;
    if (typeof value === "string") setForm((p) => ({ ...p, [name]: value.trim() }));
  };

  // Inline field errors (friendly + specific)
  const fieldErrors = useMemo(() => {
    const fe = {};
    if (!form.name || form.name.trim().length < 2) fe.name = "Material name must be at least 2 characters.";
    if (!form.category) fe.category = "Category is required.";
    if (!form.uom) fe.uom = "Unit of measurement is required.";

    const q = String(form.quantity).trim();
    if (q === "" || isNaN(q)) fe.quantity = "Quantity must be a number.";
    else if (Number(q) < 0) fe.quantity = "Quantity cannot be negative.";

    const ro = String(form.reorderLevel).trim();
    if (ro === "" || isNaN(ro)) fe.reorderLevel = "Reorder level must be a number.";
    else if (Number(ro) < 0) fe.reorderLevel = "Reorder level cannot be negative.";

    return fe;
  }, [form]);

  const quantityNum = Number(form.quantity || 0);
  const reorderNum = Number(form.reorderLevel || 0);
  const quantityIsNegative = quantityNum < 0;
  const belowReorder = !isNaN(quantityNum) && !isNaN(reorderNum) && quantityNum <= reorderNum;

  /* ---------- Submit ---------- */
  const validate = () => {
    const errs = [];
    if (!form.name || form.name.trim().length < 2) errs.push("Material name must be at least 2 characters.");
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
    if (v.length) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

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
      const ok = res?.ok ?? res?.data?.ok ?? (typeof res === "object" && !!res.data && res.status === 200);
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
      if (err?.response?.status === 409) {
        setErrors([server?.message || "Quantity cannot be negative."]);
      } else {
        setErrors(server?.errors ?? [server?.message ?? err.message]);
      }
    } finally {
      setSaving(false);
    }
  };

  /* ---------- UI ---------- */
  if (loading) return <div className="max-w-5xl mx-auto px-4 py-6">Loading…</div>;

  return (
    <div className="min-h-screen" style={{ background: CLOUD }}>
      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-sm" style={{ background: "#ECF3FF", color: NAVY }}>
              Edit Raw Material
            </span>
            <p className="hidden md:block text-sm text-gray-600">Update details and stock thresholds.</p>
          </div>
          <Link
            to="/inventory/raw-materials"
            className="px-4 h-10 rounded-lg border inline-flex items-center justify-center"
            style={{ color: NAVY, borderColor: NAVY, background: WHITE }}
          >
            Back to list
          </Link>
        </div>

        {/* Error banner (server + submit list) */}
        {errors.length > 0 && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-xl mb-5">
            <ul className="list-disc pl-5 space-y-1">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Form */}
          <form onSubmit={submit} className="lg:col-span-2 space-y-6">
            <Section title="Basics">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <Label>Material Name *</Label>
                  <Input
                    name="name"
                    value={form.name}
                    onChange={handle}
                    onBlur={trimOnBlur}
                    placeholder="e.g., Glossy Paper A4 / Cyan Ink"
                  />
                  {fieldErrors.name && <p className="text-xs text-red-600 mt-1">{fieldErrors.name}</p>}
                </div>

                <div>
                  <Label>Category *</Label>
                  <Select name="category" value={form.category} onChange={handle}>
                    <option value="">-- select --</option>
                    {CATEGORY.map((c) => <option key={c} value={c}>{c}</option>)}
                  </Select>
                  {fieldErrors.category && <p className="text-xs text-red-600 mt-1">{fieldErrors.category}</p>}
                </div>

                <div>
                  <Label>Unit of Measurement *</Label>
                  <Select name="uom" value={form.uom} onChange={handle}>
                    <option value="">-- select --</option>
                    {UOM.map((u) => <option key={u} value={u}>{u}</option>)}
                  </Select>
                  {fieldErrors.uom && <p className="text-xs text-red-600 mt-1">{fieldErrors.uom}</p>}
                </div>

                <div className="md:col-span-2">
                  <Label>Description</Label>
                  <Textarea
                    name="description"
                    value={form.description}
                    onChange={handle}
                    onBlur={trimOnBlur}
                    rows={3}
                    placeholder="Optional notes"
                  />
                </div>
              </div>
            </Section>

            <Section title="Stock">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label>Quantity *</Label>
                  <Input
                    type="number"
                    step="any"
                    name="quantity"
                    value={form.quantity}
                    onChange={handle}
                    className={quantityIsNegative ? "border-red-400 bg-red-50" : ""}
                  />
                  {fieldErrors.quantity && <p className="text-xs text-red-600 mt-1">{fieldErrors.quantity}</p>}
                </div>

                <div>
                  <Label>Reorder Level *</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    name="reorderLevel"
                    value={form.reorderLevel}
                    onChange={handle}
                  />
                  {fieldErrors.reorderLevel && <p className="text-xs text-red-600 mt-1">{fieldErrors.reorderLevel}</p>}
                </div>
              </div>

              {belowReorder && !quantityIsNegative && (
                <div className="mt-3 rounded-lg px-3 py-2 border text-sm"
                     style={{ background: "#FFF7ED", borderColor: "#FDBA74", color: "#9A3412" }}>
                  Quantity is at or below the reorder level. Consider creating a supply order.
                </div>
              )}
            </Section>

            <Section title="Brand">
              <Label>Brand</Label>
              <Input
                name="brand"
                value={form.brand}
                onChange={handle}
                onBlur={trimOnBlur}
                placeholder="Double A / Epson / HP"
              />
            </Section>

            {/* Actions (sticky feel on mobile) */}
            <div
              className="flex gap-3 sticky bottom-3 p-2 rounded-xl"
              style={{ background: "rgba(243,245,248,0.9)", backdropFilter: "blur(6px)" }}
            >
              <BtnPrimary type="submit" disabled={saving || quantityIsNegative} title={quantityIsNegative ? "Fix errors before saving" : ""}>
                {saving ? "Saving…" : "Save changes"}
              </BtnPrimary>
              <BtnGhost type="button" onClick={() => navigate("/inventory/raw-materials")} disabled={saving}>
                Cancel
              </BtnGhost>
            </div>
          </form>

          {/* Summary sidecard */}
          <aside className="lg:col-span-1 space-y-5">
            <Section title="Status">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-gray-200 py-3 text-center" style={{ background: WHITE }}>
                  <div className="text-xs text-gray-500">Quantity</div>
                  <div className="font-semibold" style={{ color: NAVY }}>{form.quantity === "" ? "—" : Number(form.quantity)}</div>
                </div>
                <div className="rounded-lg border border-gray-200 py-3 text-center" style={{ background: WHITE }}>
                  <div className="text-xs text-gray-500">Reorder</div>
                  <div className="font-semibold" style={{ color: NAVY }}>{form.reorderLevel === "" ? "—" : Number(form.reorderLevel)}</div>
                </div>
              </div>

              <div className="mt-3">
                {quantityIsNegative ? (
                  <div className="rounded-lg px-3 py-2 text-sm border border-red-300 bg-red-50 text-red-700">
                    Quantity cannot be negative.
                  </div>
                ) : belowReorder ? (
                  <div className="rounded-lg px-3 py-2 text-sm border" style={{ background: "#FEF3C7", borderColor: "#FDE68A", color: "#92400E" }}>
                    Below reorder level — restock soon.
                  </div>
                ) : (
                  <div className="rounded-lg px-3 py-2 text-sm border border-green-200 bg-green-50 text-green-700">
                    Stock looks healthy.
                  </div>
                )}
              </div>
            </Section>

            <Section title="Tips" accent="#22C55E">
              <ul className="list-disc pl-5 text-sm space-y-1 text-gray-700">
                <li>Keep “Description” for vendor notes or grade information.</li>
                <li>Use a clear UOM (Reams, Rolls, Liters) to avoid confusion.</li>
                <li>Set a realistic reorder level based on usage rate.</li>
              </ul>
            </Section>
          </aside>
        </div>
      </div>
    </div>
  );
}
