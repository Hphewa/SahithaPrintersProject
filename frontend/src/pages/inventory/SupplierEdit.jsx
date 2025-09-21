// frontend/src/pages/inventory/SupplierEdit.jsx
import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api, { API_BASE, listRawMaterials } from "../../services/api";

/** Theme tokens */
const THEME = {
  bgSoft: "#F3F5F8",   // site background
  navy: "#0B1F44",     // primary
  navySoft: "#102a5c", // gradient end
  border: "#E9EDF1",   // subtle borders
};

export default function SupplierEdit() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  const [form, setForm] = useState({
    email: "",
    name: "",
    company_name: "",
    phone_number: "",
    address: "",
    nic: "",
    supply_category: "",
  });

  const [existingDocUrl, setExistingDocUrl] = useState("");
  const [newDocument, setNewDocument] = useState(null);

  const [materials, setMaterials] = useState([]);
  const [selected, setSelected] = useState({}); // { materialId: { price, leadTimeDays, minOrderQty } }

  useEffect(() => {
    (async () => {
      try {
        setBusy(true);
        setErr("");

        const [matsResp, supResp] = await Promise.all([
          listRawMaterials(),
          api.get(`/api/users/suppliers/${id}`),
        ]);

        const rows = matsResp?.data || matsResp?.items || matsResp || [];
        setMaterials(Array.isArray(rows) ? rows : []);

        const s = supResp?.data || {};
        setForm({
          email: s.email || s.person_id?.usermail || "",
          name: s.name || "",
          company_name: s.company_name || "",
          phone_number: s.phone_number || "",
          address: s.address || "",
          nic: s.nic || "",
          supply_category: s.supply_category || "",
        });

        setExistingDocUrl(s.document?.url || s.document_url || "");

        const map = {};
        (s.items || []).forEach((it) => {
          map[it.material?._id || it.material] = {
            price: it.price ?? "",
            leadTimeDays: it.leadTimeDays ?? "",
            minOrderQty: it.minOrderQty ?? "",
          };
        });
        setSelected(map);
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        setBusy(false);
      }
    })();
  }, [id]);

  const categories = useMemo(() => {
    const s = new Set(
      materials.map((m) => (m.category || "").trim()).filter((c) => c.length > 0)
    );
    return Array.from(s).sort();
  }, [materials]);

  const filteredMaterials = useMemo(() => {
    if (!form.supply_category) return [];
    return materials.filter(
      (m) => (m.category || "").trim() === form.supply_category.trim()
    );
  }, [materials, form.supply_category]);

  // If category changes, start fresh (keeps your original behavior)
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
      if (copy[mat._id]) delete copy[mat._id];
      else copy[mat._id] = { price: "", leadTimeDays: "", minOrderQty: "" };
      return copy;
    });
  };

  const onItemField = (matId, field, value) => {
    setSelected((prev) => ({ ...prev, [matId]: { ...prev[matId], [field]: value } }));
  };

  const onSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr("");

    try {
      const items = Object.entries(selected).map(([material, vals]) => {
        const toNum = (v) => (v === "" || v == null ? undefined : Number(v));
        return {
          material,
          price: toNum(vals.price),
          leadTimeDays: toNum(vals.leadTimeDays),
          minOrderQty: toNum(vals.minOrderQty),
        };
      });

      if (!form.supply_category) throw new Error("Please select a Supply Category.");

      const fd = new FormData();
      Object.entries({
        email: form.email,
        name: form.name,
        company_name: form.company_name,
        phone_number: form.phone_number,
        address: form.address,
        nic: form.nic,
        supply_category: form.supply_category,
      }).forEach(([k, v]) => {
        if (v !== undefined && v !== null) fd.append(k, v);
      });

      fd.append("items", JSON.stringify(items));
      if (newDocument) fd.append("document", newDocument);

      await api.put(`/api/users/suppliers/${id}`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      navigate("/inventory/suppliers", { replace: true });
    } catch (e2) {
      const msg = e2?.response?.data?.message || e2?.message || "Failed to update supplier";
      const details = e2?.response?.data?.details;
      if (Array.isArray(details) && details.length) {
        const d = details.map((x) => `${x.name} (category: ${x.category || "n/a"})`).join(", ");
        setErr(`${msg}. Problem items: ${d}`);
      } else {
        setErr(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  if (busy) {
    return (
      <div className="min-h-[50vh] grid place-items-center" style={{ background: THEME.bgSoft }}>
        <div className="animate-pulse text-gray-600">Loading…</div>
      </div>
    );
  }

  const absDocUrl = existingDocUrl ? `${API_BASE}${existingDocUrl}` : "";

  return (
    <div style={{ backgroundColor: THEME.bgSoft }}>
      {/* Header / Hero */}
      <div
        className="w-full py-6"
        style={{
          background: `linear-gradient(90deg, ${THEME.navy} 0%, ${THEME.navySoft} 100%)`,
          color: "#fff",
        }}
      >
        <div className="max-w-6xl mx-auto px-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Edit Supplier</h1>
            <p className="text-sm opacity-80">Update supplier details and their material links.</p>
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

      {/* Body */}
      <div className="max-w-6xl mx-auto px-4 py-8">
        {err ? (
          <div
            className="mb-5 rounded-lg px-4 py-3 text-sm"
            style={{ background: "#fff1f2", border: "1px solid #fecdd3", color: "#881337" }}
          >
            {err}
          </div>
        ) : null}

        <form onSubmit={onSave} className="grid lg:grid-cols-3 gap-6">
          {/* Left: Account + Contact */}
          <section
            className="lg:col-span-2 rounded-2xl shadow-sm"
            style={{ background: "#fff", border: `1px solid ${THEME.border}` }}
          >
            <div className="p-5 border-b" style={{ borderColor: THEME.border }}>
              <h2 className="font-semibold">Account & Company</h2>
              <p className="text-sm text-gray-500 mt-1">
                Keep the email up to date—this is the login for the supplier.
              </p>
            </div>

            <div className="p-5 grid md:grid-cols-2 gap-4">
              <Input label="Contact person name" name="name" value={form.name} onChange={onChange} required />
              <Input label="Company name" name="company_name" value={form.company_name} onChange={onChange} required />
              <Input type="email" label="Email" name="email" value={form.email} onChange={onChange} required />
              <Input label="NIC" name="nic" value={form.nic} onChange={onChange} />
              <div className="md:col-span-2">
                <Input label="Phone" name="phone_number" value={form.phone_number} onChange={onChange} />
              </div>
              <div className="md:col-span-2">
                <Input label="Address" name="address" value={form.address} onChange={onChange} />
              </div>
            </div>

            <div className="px-5 pb-5">
              {/* Existing doc link */}
              {absDocUrl ? (
                <div
                  className="rounded-xl p-3 mb-3 text-sm"
                  style={{ background: THEME.bgSoft, border: `1px solid ${THEME.border}` }}
                >
                  Current document:&nbsp;
                  <a className="underline" href={absDocUrl} target="_blank" rel="noreferrer">
                    {absDocUrl}
                  </a>
                </div>
              ) : null}

              {/* File upload */}
              <label className="block text-sm font-medium mb-2">Replace document (optional)</label>
              <label
                htmlFor="docInput"
                className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 cursor-pointer"
                style={{ border: `1px dashed ${THEME.border}`, background: THEME.bgSoft }}
              >
                <div className="text-sm">
                  <div className="font-medium">Choose a file or drag &amp; drop</div>
                  <div className="text-gray-500">
                    Accepted: PDF, AI, EPS, PSD, PNG, JPG, TIFF, SVG, ZIP, DOC, DOCX • Max 15MB
                  </div>
                  {newDocument ? (
                    <div className="mt-1 text-gray-700">
                      Selected: <span className="font-medium">{newDocument.name}</span>
                    </div>
                  ) : null}
                </div>
                <span
                  className="px-3 py-2 rounded-lg text-sm font-medium"
                  style={{ background: THEME.navy, color: "#fff" }}
                >
                  Browse
                </span>
              </label>
              <input
                id="docInput"
                type="file"
                accept=".pdf,.ai,.eps,.psd,.png,.jpg,.jpeg,.tif,.tiff,.svg,.zip,.doc,.docx"
                className="hidden"
                onChange={(e) => setNewDocument(e.target.files?.[0] || null)}
              />
              <div className="text-xs text-gray-500 mt-1">Leave empty to keep the current document.</div>
            </div>
          </section>

          {/* Right: Category + Materials */}
          <section
            className="rounded-2xl shadow-sm h-fit"
            style={{ background: "#fff", border: `1px solid ${THEME.border}` }}
          >
            <div className="p-5 border-b" style={{ borderColor: THEME.border }}>
              <h2 className="font-semibold">Supply Category & Materials</h2>
              <p className="text-sm text-gray-500 mt-1">
                Only materials in the selected category can be linked to this supplier.
              </p>
            </div>

            <div className="p-5">
              <label className="block text-sm font-medium mb-2">Category</label>
              <select
                className="w-full rounded-xl px-3 py-2 border focus:outline-none"
                style={{ borderColor: THEME.border }}
                name="supply_category"
                value={form.supply_category}
                onChange={onChange}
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
                      No raw materials found in this category.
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
              disabled={saving}
              className="rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-60"
              style={{ background: THEME.navy, color: "#fff" }}
            >
              {saving ? "Saving…" : "Save changes"}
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
