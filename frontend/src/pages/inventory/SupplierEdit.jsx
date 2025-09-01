// src/pages/inventory/SupplierEdit.jsx
import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api, { listRawMaterials } from "../../services/api";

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
  const [selected, setSelected] = useState({}); // { [materialId]: { price, leadTimeDays, minOrderQty } }

  // Load materials + supplier
  useEffect(() => {
    (async () => {
      try {
        setBusy(true);
        setErr("");

        const [matsResp, supResp] = await Promise.all([
          listRawMaterials(),                         // { ok, data: [] }
          api.get(`/api/users/suppliers/${id}`),      // { ...supplier, items: [] }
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

        // Pre-select items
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

  // categories for dropdown
  const categories = useMemo(() => {
    const s = new Set(
      materials.map((m) => (m.category || "").trim()).filter((c) => c.length > 0)
    );
    return Array.from(s).sort();
  }, [materials]);

  // filter materials by the selected category
  const filteredMaterials = useMemo(() => {
    if (!form.supply_category) return [];
    return materials.filter(
      (m) => (m.category || "").trim() === form.supply_category.trim()
    );
  }, [materials, form.supply_category]);

  // if category changes, clear selections (enforce consistency)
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

      // Build multipart form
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

      // send items as JSON string
      fd.append("items", JSON.stringify(items));

      if (newDocument) {
        fd.append("document", newDocument); // field name must match upload.single("document")
      }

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

  if (busy) return <div className="max-w-3xl mx-auto p-6">Loading…</div>;

  return (
    <div className="max-w-3xl mx-auto p-6">
      <h2 className="text-xl font-semibold mb-4">Edit Supplier</h2>
      {err && <div className="text-red-600 mb-3">{err}</div>}

      <form onSubmit={onSave} className="grid gap-4">
        {/* Identity */}
        <div className="grid md:grid-cols-2 gap-3">
          <input className="input input-bordered" name="name" placeholder="Contact person name"
                 value={form.name} onChange={onChange} required />
          <input className="input input-bordered" name="company_name" placeholder="Company name"
                 value={form.company_name} onChange={onChange} required />
          <input className="input input-bordered" type="email" name="email" placeholder="Email"
                 value={form.email} onChange={onChange} required />
          <input className="input input-bordered" name="nic" placeholder="NIC"
                 value={form.nic} onChange={onChange} />
          <input className="input input-bordered md:col-span-2" name="phone_number" placeholder="Phone"
                 value={form.phone_number} onChange={onChange} />
          <input className="input input-bordered md:col-span-2" name="address" placeholder="Address"
                 value={form.address} onChange={onChange} />
        </div>

        {/* Document */}
        <div className="grid gap-2">
          {existingDocUrl && (
            <div className="text-sm">
              Current document:{" "}
              <a className="link" href={existingDocUrl} target="_blank" rel="noreferrer">
                {existingDocUrl}
              </a>
            </div>
          )}
          <input
            type="file"
            accept=".pdf,.ai,.eps,.psd,.png,.jpg,.jpeg,.tif,.tiff,.svg,.zip,.doc,.docx"
            onChange={(e) => setNewDocument(e.target.files?.[0] || null)}
            className="file-input file-input-bordered"
          />
          <div className="text-xs text-gray-500">Max 15MB. Leave empty to keep the current document.</div>
        </div>

        {/* Supply category (must match material categories) */}
        <div className="grid md:grid-cols-2 gap-3">
          <select
            className="select select-bordered"
            name="supply_category"
            value={form.supply_category}
            onChange={onChange}
            required
          >
            <option value="">-- Select Supply Category --</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {/* Materials picker */}
        {form.supply_category && (
          <div className="border rounded-lg p-3">
            <div className="mb-2 font-medium">Raw materials in “{form.supply_category}”</div>

            {filteredMaterials.length === 0 ? (
              <div className="text-sm text-gray-500">No raw materials found in this category.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table table-zebra w-full">
                  <thead>
                    <tr>
                      <th className="w-10">Use</th>
                      <th>Material</th>
                      <th className="w-36">Price</th>
                      <th className="w-40">Lead Time (days)</th>
                      <th className="w-40">Min Order Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMaterials.map((m) => {
                      const sel = selected[m._id];
                      return (
                        <tr key={m._id}>
                          <td>
                            <input
                              type="checkbox"
                              className="checkbox"
                              checked={!!sel}
                              onChange={() => toggleMaterial(m)}
                            />
                          </td>
                          <td>
                            <div className="font-medium">{m.name}</div>
                            <div className="text-xs opacity-70">{m.description || ""}</div>
                          </td>
                          <td>
                            <input
                              type="number"
                              className="input input-bordered w-full"
                              value={sel?.price ?? ""}
                              onChange={(e) => onItemField(m._id, "price", e.target.value)}
                              disabled={!sel}
                              min="0"
                              step="0.01"
                              placeholder="e.g. 120.00"
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              className="input input-bordered w-full"
                              value={sel?.leadTimeDays ?? ""}
                              onChange={(e) => onItemField(m._id, "leadTimeDays", e.target.value)}
                              disabled={!sel}
                              min="0"
                              step="1"
                              placeholder="e.g. 7"
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              className="input input-bordered w-full"
                              value={sel?.minOrderQty ?? ""}
                              onChange={(e) => onItemField(m._id, "minOrderQty", e.target.value)}
                              disabled={!sel}
                              min="0"
                              step="1"
                              placeholder="e.g. 100"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="text-xs text-gray-500 mt-2">
                  Tip: Leave price/lead time/min qty blank if unknown — they’ll be omitted.
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex gap-2">
          <button className="btn" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
          <Link className="btn btn-ghost" to="/inventory/suppliers">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
