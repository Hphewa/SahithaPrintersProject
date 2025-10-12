// frontend/src/pages/inventory/SupplierEdit.jsx
import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api, { API_BASE, listRawMaterials } from "../../services/api";

/** Theme */
const THEME = {
  pageBg: "#F1F5FB",
  panel: "#FFFFFF",
  navy: "#0B1F44",
  navySoft: "#102A5C",
  border: "#E4E9F1",
  sub: "#64748B",
  blueSoft: "#EDF4FF",
  blueChip: "#DDEAFF",
  graySoft: "#EEF2F7",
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
  // selected[matId] = { price, leadTimeDays, minOrderQty }
  const [selected, setSelected] = useState({});

  /* ------------ load ------------ */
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

  /* ------------ derived ------------ */
  const categories = useMemo(() => {
    const s = new Set(
      materials.map((m) => (m.category || "").trim()).filter(Boolean)
    );
    return Array.from(s).sort();
  }, [materials]);

  const filteredMaterials = useMemo(() => {
    if (!form.supply_category) return [];
    return materials.filter(
      (m) => (m.category || "").trim() === form.supply_category.trim()
    );
  }, [materials, form.supply_category]);

  const selectedCount = useMemo(() => Object.keys(selected).length, [selected]);

  /* ------------ handlers ------------ */
  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  };

  useEffect(() => {
    setSelected({});
  }, [form.supply_category]);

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
      if (!form.supply_category) throw new Error("Please select a Supply Category.");

      const items = Object.entries(selected).map(([material, vals]) => {
        const toNum = (v) => (v === "" || v == null ? undefined : Number(v));
        return {
          material,
          price: toNum(vals.price),
          leadTimeDays: toNum(vals.leadTimeDays),
          minOrderQty: toNum(vals.minOrderQty),
        };
      });

      const fd = new FormData();
      Object.entries({
        email: form.email,
        name: form.name,
        company_name: form.company_name,
        phone_number: form.phone_number,
        address: form.address,
        nic: form.nic,
        supply_category: form.supply_category,
        items: JSON.stringify(items),
      }).forEach(([k, v]) => fd.append(k, v ?? ""));

      if (newDocument) fd.append("document", newDocument);

      await api.put(`/api/users/suppliers/${id}`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      navigate("/inventory/suppliers", { replace: true });
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2?.message || "Failed to update supplier");
    } finally {
      setSaving(false);
    }
  };

  if (busy) {
    return (
      <div className="min-h-[50vh] grid place-items-center" style={{ background: THEME.pageBg }}>
        <div className="animate-pulse text-gray-600">Loading…</div>
      </div>
    );
  }

  const absDocUrl = existingDocUrl ? `${API_BASE}${existingDocUrl}` : "";

  return (
    <div style={{ backgroundColor: THEME.pageBg }}>
      {/* Page styles */}
      <style>{`
        .supplier-edit input[type="number"]::-webkit-outer-spin-button,
        .supplier-edit input[type="number"]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        .supplier-edit input[type="number"] { -moz-appearance: textfield; }

        /* ONE consistent field size */
        .field-std {
          height: 44px;
          line-height: 44px;   /* centers the caret/text vertically */
          font-size: 15px;
        }

        .adorn-wrap { position: relative; }
        .adorn-wrap .adorn {
          position: absolute; left: 10px; top: 50%; transform: translateY(-50%);
          padding: 2px 8px; border: 1px solid ${THEME.border};
          background: ${THEME.blueChip}; border-radius: 8px; font-size: 12px; font-weight: 700; color:${THEME.navy};
        }
        /* Make the price input (with adorn) exactly the same vertical metrics */
        .adorn-wrap input {
          padding-left: 58px;
          height: 44px;
          line-height: 44px;
        }

        .card { background:${THEME.panel}; border:1px solid ${THEME.border}; border-radius:18px; box-shadow:0 2px 10px rgba(11,31,68,.04); }
        .mcard { background:${THEME.panel}; border:1px solid ${THEME.border}; border-radius:16px; }
        .mcard.active { border-color:${THEME.navy}; background:${THEME.blueSoft}; box-shadow:0 4px 14px rgba(11,31,68,.12); }

        .chip { padding:2px 8px; border-radius:999px; font-size:11px; font-weight:700; background:${THEME.blueChip}; color:${THEME.navy}; border:1px solid ${THEME.border}; }

        .savebar {
          position: sticky; bottom: 0; z-index: 30;
          backdrop-filter: blur(6px);
          background: rgba(255,255,255,0.9);
          border-top: 1px solid ${THEME.border};
          border-bottom-left-radius: 18px;
          border-bottom-right-radius: 18px;
        }
      `}</style>

      {/* Header */}
      <div
        style={{
          background: `linear-gradient(180deg, ${THEME.navy} 0%, ${THEME.navySoft} 100%)`,
          color: "#fff",
        }}
      >
        <div className="mx-auto px-6 py-6" style={{ width: "98vw", maxWidth: 1440 }}>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Edit Supplier</h1>
              <p className="text-sm opacity-80 mt-1">Update supplier details and link materials.</p>
            </div>
            <Link
              to="/inventory/suppliers"
              className="rounded-lg px-4 py-2 text-sm font-semibold"
              style={{ backgroundColor: "rgba(255,255,255,0.15)" }}
            >
              Back to list
            </Link>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="supplier-edit mx-auto px-6 py-6" style={{ width: "98vw", maxWidth: 1440 }}>
        {err && (
          <div
            className="mb-5 rounded-lg px-4 py-3 text-sm"
            style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B" }}
          >
            {err}
          </div>
        )}

        <form onSubmit={onSave} className="grid grid-cols-12 gap-6">
          {/* LEFT: Account */}
          <section className="col-span-12 xl:col-span-4 card">
            <div className="p-5 border-b" style={{ borderColor: THEME.border }}>
              <h2 className="font-semibold">Account & Company</h2>
              <p className="text-sm" style={{ color: THEME.sub }}>
                Keep the email up to date — this is the supplier’s login.
              </p>
            </div>

            <div className="p-5 grid md:grid-cols-2 gap-4">
              <Input label="Contact person name" name="name" value={form.name} onChange={onChange} required />
              <Input label="Company name" name="company_name" value={form.company_name} onChange={onChange} required />
              <Input type="email" label="Email" name="email" value={form.email} onChange={onChange} required />
              <Input label="NIC" name="nic" value={form.nic} onChange={onChange} />
              <Input className="md:col-span-2" label="Phone" name="phone_number" value={form.phone_number} onChange={onChange} />
              <Input className="md:col-span-2" label="Address" name="address" value={form.address} onChange={onChange} />

              {absDocUrl ? (
                <div className="md:col-span-2">
                  <DocumentCard url={absDocUrl} />
                </div>
              ) : null}

              <div className="md:col-span-2">
                <label className="block text-sm font-medium mb-2">Replace document (optional)</label>
                <label
                  htmlFor="docInput"
                  className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 cursor-pointer"
                  style={{ border: `1px dashed ${THEME.border}`, background: THEME.graySoft }}
                >
                  <div className="text-sm">
                    <div className="font-medium">Choose a file or drag &amp; drop</div>
                    <div className="text-gray-500">
                      Accepted: PDF, AI, EPS, PSD, PNG, JPG, TIFF, SVG, ZIP, DOC, DOCX • Max 15MB
                    </div>
                    {newDocument && (
                      <div className="mt-1 text-gray-700">
                        Selected: <span className="font-medium">{newDocument.name}</span>
                      </div>
                    )}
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
            </div>
          </section>

          {/* RIGHT: Materials */}
          <section className="col-span-12 xl:col-span-8 card">
            <div
              className="p-5 border-b flex flex-wrap items-center justify-between gap-3"
              style={{ borderColor: THEME.border, background: THEME.blueSoft, borderTopLeftRadius: 18, borderTopRightRadius: 18 }}
            >
              <div>
                <h2 className="font-semibold">Supply Category & Materials</h2>
                <p className="text-sm" style={{ color: THEME.sub }}>
                  Only materials in the selected category can be linked to this supplier.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="chip">Selected: {selectedCount}</span>
                <select
                  className="w-64 rounded-lg px-3 py-2 border focus:outline-none"
                  style={{ borderColor: THEME.border, background: "#fff" }}
                  name="supply_category"
                  value={form.supply_category}
                  onChange={onChange}
                  required
                >
                  <option value="">— Select category —</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-5">
              {!form.supply_category ? (
                <Hint>Choose a category to view materials.</Hint>
              ) : filteredMaterials.length === 0 ? (
                <Hint>No raw materials found in “{form.supply_category}”.</Hint>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredMaterials.map((m) => {
                    const sel = selected[m._id];
                    const active = !!sel;
                    return (
                      <div key={m._id} className={`mcard ${active ? "active" : ""}`}>
                        {/* header */}
                        <div className="flex items-center justify-between gap-3 px-4 pt-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <input
                              type="checkbox"
                              className="mt-1 h-4 w-4"
                              checked={active}
                              onChange={() => toggleMaterial(m)}
                              aria-label={`Use ${m.name}`}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold truncate">{m.name}</div>
                              <div className="text-[11px]" style={{ color: THEME.sub }}>
                                {m.category || "—"}
                              </div>
                            </div>
                          </div>
                          {m.uom ? <span className="chip">UoM: {m.uom}</span> : null}
                        </div>

                        {/* fields row – everything shares .field-std and the row is items-center */}
                        <div className="grid grid-cols-3 gap-3 px-4 pb-4 pt-3 items-center">
                          {/* PRICE */}
                          <label className="block">
                            <span className="block text-xs" style={{ color: THEME.sub }}>Price</span>
                            <div className="adorn-wrap">
                              <div className="adorn">LKR</div>
                              <input
                                type="number"
                                inputMode="decimal"
                                min="0"
                                step="any"
                                placeholder="e.g. 250.00"
                                className="w-full rounded-lg border field-std focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                                style={{ borderColor: THEME.border, background: active ? "#fff" : THEME.graySoft }}
                                value={sel?.price ?? ""}
                                onChange={(e) => onItemField(m._id, "price", e.target.value)}
                                disabled={!active}
                              />
                            </div>
                          </label>

                          {/* LEAD TIME */}
                          <label className="block">
                            <span className="block text-xs" style={{ color: THEME.sub }}>Lead time (days)</span>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              placeholder="7"
                              className="w-full rounded-lg border field-std focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                              style={{ borderColor: THEME.border, background: active ? "#fff" : THEME.graySoft }}
                              value={sel?.leadTimeDays ?? ""}
                              onChange={(e) => onItemField(m._id, "leadTimeDays", e.target.value)}
                              disabled={!active}
                            />
                          </label>

                          {/* MIN ORDER QTY */}
                          <label className="block">
                            <span className="block text-xs" style={{ color: THEME.sub }}>Min order qty</span>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              placeholder="100"
                              className="w-full rounded-lg border field-std focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                              style={{ borderColor: THEME.border, background: active ? "#fff" : THEME.graySoft }}
                              value={sel?.minOrderQty ?? ""}
                              onChange={(e) => onItemField(m._id, "minOrderQty", e.target.value)}
                              disabled={!active}
                            />
                          </label>
                        </div>

                        <div className="text-[11px] px-4 pb-3" style={{ color: THEME.sub }}>
                          Leave blank if unknown — values will be omitted.
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* actions */}
            <div className="savebar px-5 py-3 flex items-center justify-end gap-3">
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
          </section>
        </form>
      </div>
    </div>
  );
}

/* ---------- helpers ---------- */

function Input({ label, className = "", ...props }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-sm font-medium mb-1">{label}</span>
      <input
        {...props}
        className="w-full rounded-lg px-3 py-2 border focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
        style={{ borderColor: THEME.border, background: "#fff" }}
      />
    </label>
  );
}

function Hint({ children }) {
  return (
    <div
      className="rounded-xl p-4 text-sm"
      style={{ background: THEME.blueSoft, border: `1px solid ${THEME.border}`, color: THEME.navy }}
    >
      {children}
    </div>
  );
}

function DocumentCard({ url }) {
  const name = fileNameFromUrl(url);
  return (
    <div
      className="rounded-xl p-3 mb-2 flex items-center justify-between gap-3"
      style={{ background: "#fff", border: `1px solid ${THEME.border}` }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="h-10 w-10 rounded-lg grid place-items-center"
          style={{ background: THEME.blueSoft, border: `1px solid ${THEME.border}`, color: THEME.navy }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" strokeWidth="1.6" />
            <path d="M14 2v6h6M8 10h8M8 14h8M8 18h6" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium truncate" title={name}>{name}</div>
          <div className="text-xs text-gray-500 truncate" title={url}>{url}</div>
        </div>
      </div>
      <div className="shrink-0 flex items-center gap-2">
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="px-3 py-1.5 rounded-lg text-sm font-medium"
          style={{ background: THEME.navy, color: "#fff" }}
        >
          View
        </a>
        <a
          href={url}
          download
          className="px-3 py-1.5 rounded-lg text-sm font-medium"
          style={{ border: `1px solid ${THEME.border}`, background: "#fff" }}
        >
          Download
        </a>
      </div>
    </div>
  );
}

function fileNameFromUrl(u = "") {
  try {
    const last = u.split("?")[0].split("#")[0].split("/").pop() || "document";
    return decodeURIComponent(last);
  } catch {
    return "document";
  }
}
