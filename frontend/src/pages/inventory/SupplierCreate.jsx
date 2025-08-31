// src/pages/inventory/SupplierCreate.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api, { listRawMaterials } from "../../services/api";

export default function SupplierCreate() {
  const [form, setForm] = useState({
    email: "",
    password: "",
    name: "",
    company_name: "",
    phone_number: "",
    address: "",
    nic: "",
    document_url: "",     // optional fallback (still supported)
    supply_category: "",
  });

  const [docFile, setDocFile] = useState(null);     // ← NEW: file state
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [materials, setMaterials] = useState([]);   // full list from backend
  const [selected, setSelected] = useState({});     // { [materialId]: { price, leadTimeDays, minOrderQty } }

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
      materials
        .map((m) => (m.category || "").trim())
        .filter((c) => c.length > 0)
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

  // Clear selected items if category changes (to enforce category match)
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
        // Convert numeric strings -> numbers (only if provided)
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

      // ---- Build multipart/form-data payload (so Multer sees req.file) ----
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
      fd.append("items", JSON.stringify(items)); // IMPORTANT for multipart

      // The field name MUST match upload.single("document") on the route
      if (docFile) fd.append("document", docFile);

      await api.post("/auth/register/supplier", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      navigate("/inventory/suppliers", { replace: true });
    } catch (e2) {
      // Show backend message incl. possible mismatch details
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

  return (
    <div className="max-w-3xl mx-auto p-6">
      <h2 className="text-xl font-semibold mb-4">Add Supplier</h2>
      {err && <div className="text-red-600 mb-3">{err}</div>}

      <form onSubmit={onSubmit} className="grid gap-4">
        {/* Identity */}
        <div className="grid md:grid-cols-2 gap-3">
          <input
            className="input input-bordered"
            name="name"
            placeholder="Contact person name"
            value={form.name}
            onChange={onChange}
            required
          />
          <input
            className="input input-bordered"
            name="company_name"
            placeholder="Company name"
            value={form.company_name}
            onChange={onChange}
            required
          />
          <input
            className="input input-bordered"
            type="email"
            name="email"
            placeholder="Email"
            value={form.email}
            onChange={onChange}
            required
          />
          <input
            className="input input-bordered"
            type="password"
            name="password"
            placeholder="Password (min 6)"
            value={form.password}
            onChange={onChange}
            minLength={6}
            required
          />
        </div>

        {/* Contact / docs */}
        <div className="grid md:grid-cols-2 gap-3">
          <input
            className="input input-bordered"
            name="phone_number"
            placeholder="Phone"
            value={form.phone_number}
            onChange={onChange}
          />
          <input
            className="input input-bordered"
            name="nic"
            placeholder="NIC"
            value={form.nic}
            onChange={onChange}
          />
          <input
            className="input input-bordered md:col-span-2"
            name="address"
            placeholder="Address"
            value={form.address}
            onChange={onChange}
          />

        

          {/* NEW: actual file picker */}
          <div className="md:col-span-2">
            <input
              type="file"
              name="document"
              className="file-input file-input-bordered w-full"
              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
              onChange={(e) => setDocFile(e.target.files?.[0] || null)}
            />
            <div className="text-xs opacity-70 mt-1">
              Accepted: PDF, PNG, JPG, DOC, DOCX • Max 15MB
              {docFile ? ` • Selected: ${docFile.name}` : ""}
            </div>
          </div>
        </div>

        {/* Supply category (must match raw material categories) */}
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
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* Material picker for selected category */}
        {form.supply_category && (
          <div className="border rounded-lg p-3">
            <div className="mb-2 font-medium">
              Raw materials in “{form.supply_category}”
            </div>

            {filteredMaterials.length === 0 ? (
              <div className="text-sm text-gray-500">
                No raw materials found in this category. Create some first.
              </div>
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
                            <div className="text-xs opacity-70">
                              {m.description || ""}
                            </div>
                          </td>
                          <td>
                            <input
                              type="number"
                              className="input input-bordered w-full"
                              value={sel?.price ?? ""}
                              onChange={(e) =>
                                onItemField(m._id, "price", e.target.value)
                              }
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
                              onChange={(e) =>
                                onItemField(m._id, "leadTimeDays", e.target.value)
                              }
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
                              onChange={(e) =>
                                onItemField(m._id, "minOrderQty", e.target.value)
                              }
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
          <button className="btn" disabled={busy}>
            {busy ? "Creating…" : "Create"}
          </button>
          <Link className="btn btn-ghost" to="/inventory/suppliers">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
