// src/pages/inventory/SupplierCreate.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api, { listRawMaterials } from "../../services/api";

/** Theme */
const THEME = {
  bgSoft: "#F3F5F8",   // page background
  navy: "#0B1F44",     // deep navy accent
  navySoft: "#102a5c", // hover/alt
  border: "#E9EDF1",   // card borders
};

export default function SupplierCreate() {
  const [form, setForm] = useState({
    email: "",
    password: "",
    name: "",
    company_name: "",
    phone_number: "",
    address: "",
    nic: "",
    document_url: "", // optional fallback (still supported)
    supply_category: "",
  });

  const [docFile, setDocFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [materials, setMaterials] = useState([]);
  const [selected, setSelected] = useState({}); // { [materialId]: { price, leadTimeDays, minOrderQty } }

  const navigate = useNavigate();

  // Load raw materials once
  useEffect(() => {
    (async () => {
      try {
        const resp = await listRawMaterials();
        const rows = resp?.data || resp?.items || resp || [];
        setMaterials(Array.isArray(rows) ? rows : []);
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      }
    })();
  }, []);

  // Build distinct categories from materials
  const categories = useMemo(() => {
    const s = new Set(
      materials.map((m) => (m.category || "").trim()).filter((c) => c.length > 0)
    );
    return Array.from(s).sort();
  }, [materials]);

  // Materials filtered by selected category
  const filteredMaterials = useMemo(() => {
    if (!form.supply_category) return [];
    return materials.filter(
      (m) => (m.category || "").trim() === form.supply_category.trim()
    );
  }, [materials, form.supply_category]);

  // Clear selected items if category changes
  useEffect(() => {
    setSelected({});
  }, [form.supply_category]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  };

  const toggleMaterial = (mat) => {
    setSelected((prev) => {
      const copy = { ...prev };
      if (copy[mat._id]) {
        delete copy[mat._id];
      } else {
        copy[mat._id] = { price: "", leadTimeDays: "", minOrderQty: "" };
      }
      return copy;
    });
  };

  const onItemField = (matId, field, value) => {
    setSelected((prev) => ({
      ...prev,
      [matId]: { ...prev[matId], [field]: value },
    }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");

    try {
      // Build items array the backend expects
      const items = Object.entries(selected).map(([material, vals]) => {
        const toNum = (v) => (v === "" || v == null ? undefined : Number(v));
        return {
          material,
          price: toNum(vals.price),
          leadTimeDays: toNum(vals.leadTimeDays),
          minOrderQty: toNum(vals.minOrderQty),
        };
      });

      if (!form.supply_category) {
        throw new Error("Please select a Supply Category.");
      }
      if (!items.length) {
        throw new Error("Please select at least one raw material for this supplier.");
      }

      // Multipart body (so Multer sees req.file)
      const fd = new FormData();
      fd.append("email", form.email);
      fd.append("password", form.password);
      fd.append("name", form.name);
      fd.append("company_name", form.company_name);
      if (form.phone_number) fd.append("phone_number", form.phone_number);
      if (form.address) fd.append("address", form.address);
      if (form.nic) fd.append("nic", form.nic);
      if (form.document_url) fd.append("document_url", form.document_url); // optional fallback
      fd.append("supply_category", form.supply_category);
      fd.append("items", JSON.stringify(items));
      if (docFile) fd.append("document", docFile); // field name matches upload.single("document")

      await api.post("/auth/register/supplier", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      navigate("/inventory/suppliers", { replace: true });
    } catch (e2) {
      const msg =
        e2?.response?.data?.message ||
        e2?.message ||
        "Failed to create supplier";

      const details = e2?.response?.data?.details;
      if (Array.isArray(details) && details.length) {
        const d = details
          .map((x) => `${x.name} (category: ${x.category || "n/a"})`)
          .join(", ");
        setErr(`${msg}. Problem items: ${d}`);
      } else {
        setErr(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  // ---------- UI ----------
  return (
    <div
      className="min-h-[calc(100vh-120px)]"
      style={{ backgroundColor: THEME.bgSoft }}
    >
      {/* Header bar */}
      <div
        className="w-full py-6"
        style={{
          background: `linear-gradient(90deg, ${THEME.navy} 0%, ${THEME.navySoft} 100%)`,
          color: "#fff",
        }}
      >
        <div className="max-w-6xl mx-auto px-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Add Supplier</h1>
            <p className="text-sm opacity-80">
              Create a supplier account and link the materials they can provide.
            </p>
          </div>
          <Link
            to="/inventory/suppliers"
            className="rounded-lg px-4 py-2 text-sm font-medium"
            style={{ backgroundColor: "rgba(255,255,255,0.15)" }}
          >
            Back to list
          </Link>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {err ? (
          <div
            className="mb-5 rounded-lg px-4 py-3 text-sm"
            style={{ backgroundColor: "#fff1f2", border: "1px solid #fecdd3", color: "#881337" }}
          >
            {err}
          </div>
        ) : null}

        <form onSubmit={onSubmit} className="grid lg:grid-cols-3 gap-6">
          {/* Left column: identity + contact */}
          <section
            className="lg:col-span-2 rounded-2xl shadow-sm"
            style={{ background: "#fff", border: `1px solid ${THEME.border}` }}
          >
            <div className="p-5 border-b" style={{ borderColor: THEME.border }}>
              <h2 className="font-semibold">Account & Company</h2>
              <p className="text-sm text-gray-500 mt-1">
                Basic information to create the supplier’s login and profile.
              </p>
            </div>

            <div className="p-5 grid md:grid-cols-2 gap-4">
              <Input
                label="Contact person name"
                name="name"
                value={form.name}
                onChange={onChange}
                required
              />
              <Input
                label="Company name"
                name="company_name"
                value={form.company_name}
                onChange={onChange}
                required
              />
              <Input
                type="email"
                label="Email"
                name="email"
                value={form.email}
                onChange={onChange}
                required
              />
              <Input
                type="password"
                label="Password (min 6)"
                name="password"
                minLength={6}
                value={form.password}
                onChange={onChange}
                required
              />
              <Input
                label="Phone"
                name="phone_number"
                value={form.phone_number}
                onChange={onChange}
              />
              <Input
                label="NIC"
                name="nic"
                value={form.nic}
                onChange={onChange}
              />
              <div className="md:col-span-2">
                <Input
                  label="Address"
                  name="address"
                  value={form.address}
                  onChange={onChange}
                />
              </div>

              {/* Optional fallback URL */}
              <div className="md:col-span-2">
                <Input
                  label="Document link (optional fallback)"
                  name="document_url"
                  placeholder="https://…"
                  value={form.document_url}
                  onChange={onChange}
                />
              </div>

              {/* File uploader */}
              <div className="md:col-span-2">
                <label className="block text-sm font-medium mb-2">Upload document</label>
                <label
                  htmlFor="docInput"
                  className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 cursor-pointer"
                  style={{ border: `1px dashed ${THEME.border}`, background: THEME.bgSoft }}
                >
                  <div className="text-sm">
                    <div className="font-medium">Choose a file or drag &amp; drop</div>
                    <div className="text-gray-500">
                      Accepted: PDF, PNG, JPG, DOC, DOCX • Max 15MB
                    </div>
                    {docFile ? (
                      <div className="mt-1 text-gray-700">
                        Selected: <span className="font-medium">{docFile.name}</span>
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <span
                      className="px-3 py-2 rounded-lg text-sm font-medium"
                      style={{ background: THEME.navy, color: "#fff" }}
                    >
                      Browse
                    </span>
                  </div>
                </label>
                <input
                  id="docInput"
                  type="file"
                  className="hidden"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                  onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                />
              </div>
            </div>
          </section>

          {/* Right column: category + chooser */}
          <section
            className="rounded-2xl shadow-sm h-fit"
            style={{ background: "#fff", border: `1px solid ${THEME.border}` }}
          >
            <div className="p-5 border-b" style={{ borderColor: THEME.border }}>
              <h2 className="font-semibold">Supply Category</h2>
              <p className="text-sm text-gray-500 mt-1">
                The supplier’s category must match your raw material categories.
              </p>
            </div>

            <div className="p-5">
              <label className="block text-sm font-medium mb-2">Category</label>
              <select
                name="supply_category"
                value={form.supply_category}
                onChange={onChange}
                className="w-full rounded-xl px-3 py-2 border focus:outline-none"
                style={{ borderColor: THEME.border }}
                required
              >
                <option value="">— Select Supply Category —</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              {form.supply_category ? (
                <>
                  <div className="mt-6 mb-2 text-sm font-medium">
                    Raw materials in “{form.supply_category}”
                  </div>

                  {filteredMaterials.length === 0 ? (
                    <div
                      className="rounded-xl p-3 text-sm text-gray-600"
                      style={{ background: THEME.bgSoft, border: `1px solid ${THEME.border}` }}
                    >
                      No raw materials found in this category. Create some first.
                    </div>
                  ) : (
                    <div
                      className="rounded-xl overflow-hidden"
                      style={{ border: `1px solid ${THEME.border}` }}
                    >
                      <table className="w-full text-sm">
                        <thead
                          className="text-left text-gray-600"
                          style={{ background: THEME.bgSoft }}
                        >
                          <tr>
                            <th className="px-3 py-2 w-12">Use</th>
                            <th className="px-3 py-2">Material</th>
                            <th className="px-3 py-2 w-36">Price</th>
                            <th className="px-3 py-2 w-40">Lead Time (days)</th>
                            <th className="px-3 py-2 w-40">Min Order Qty</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredMaterials.map((m, i) => {
                            const sel = selected[m._id];
                            return (
                              <tr
                                key={m._id}
                                className={i % 2 ? "bg-white" : "bg-[rgba(243,245,248,0.5)]"}
                              >
                                <td className="px-3 py-2 align-top">
                                  <input
                                    type="checkbox"
                                    className="h-4 w-4"
                                    checked={!!sel}
                                    onChange={() => toggleMaterial(m)}
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <div className="font-medium">{m.name}</div>
                                  {m.description ? (
                                    <div className="text-xs text-gray-500">{m.description}</div>
                                  ) : null}
                                </td>
                                <td className="px-3 py-2">
                                  <SmallInput
                                    placeholder="120.00"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={sel?.price ?? ""}
                                    onChange={(e) => onItemField(m._id, "price", e.target.value)}
                                    disabled={!sel}
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <SmallInput
                                    placeholder="7"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={sel?.leadTimeDays ?? ""}
                                    onChange={(e) =>
                                      onItemField(m._id, "leadTimeDays", e.target.value)
                                    }
                                    disabled={!sel}
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <SmallInput
                                    placeholder="100"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={sel?.minOrderQty ?? ""}
                                    onChange={(e) =>
                                      onItemField(m._id, "minOrderQty", e.target.value)
                                    }
                                    disabled={!sel}
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <p className="text-xs text-gray-500 mt-2">
                    Tip: Leave price/lead time/min qty blank if unknown — they’ll be omitted.
                  </p>
                </>
              ) : null}
            </div>
          </section>

          {/* Footer actions */}
          <div className="lg:col-span-3 flex items-center gap-3 justify-end">
            <Link
              to="/inventory/suppliers"
              className="rounded-xl px-4 py-2 text-sm font-medium"
              style={{ border: `1px solid ${THEME.border}`, background: "#fff" }}
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-60"
              style={{ background: THEME.navy, color: "#fff" }}
            >
              {busy ? "Creating…" : "Create supplier"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ---------- Small UI helpers ---------- */

function Input({ label, className = "", ...props }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-sm font-medium mb-1">{label}</span>
      <input
        {...props}
        className="w-full rounded-xl px-3 py-2 border focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
        style={{ borderColor: THEME.border }}
      />
    </label>
  );
}

function SmallInput(props) {
  return (
    <input
      {...props}
      className="w-full rounded-lg px-2 py-1.5 border text-sm focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)] disabled:bg-gray-100"
      style={{ borderColor: THEME.border }}
    />
  );
}
