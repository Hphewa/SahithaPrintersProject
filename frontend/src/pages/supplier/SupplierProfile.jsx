// frontend/src/pages/account/SupplierProfile.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchMySupplierProfile,
  updateMySupplierProfile,
  listRawMaterials,
  API_BASE,
} from "../../services/api";

export default function SupplierProfile() {
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState(null);

  const [form, setForm] = useState({
    name: "",
    phone_number: "",
    address: "",
    company_name: "",
    supply_category: "",
  });
  const [docFile, setDocFile] = useState(null);
  const [materials, setMaterials] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        setBusy(true);
        setErr("");
        const [me, mats] = await Promise.all([
          fetchMySupplierProfile(),
          listRawMaterials(),
        ]);
        setInfo(me);
        setForm({
          name: me.name || "",
          phone_number: me.phone_number || "",
          address: me.address || "",
          company_name: me.company_name || "",
          supply_category: me.supply_category || "",
        });
        const rows = mats?.data || mats?.items || mats || [];
        setMaterials(Array.isArray(rows) ? rows : []);
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        setBusy(false);
      }
    })();
  }, []);

  const categories = useMemo(() => {
    const s = new Set(
      materials.map((m) => (m.category || "").trim()).filter(Boolean)
    );
    return Array.from(s).sort();
  }, [materials]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  };

  async function save() {
    setBusy(true);
    setErr("");
    try {
      await updateMySupplierProfile(form, docFile || undefined);
      const me = await fetchMySupplierProfile();
      setInfo(me);
      setDocFile(null);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  }

  if (busy && !info) return <div className="max-w-4xl mx-auto p-6">Loading…</div>;
  if (err && !info) return <div className="max-w-4xl mx-auto p-6 text-red-600">{err}</div>;
  if (!info) return null;

  const email = info.email || info.person_id?.usermail || "-";
  const docUrl = info.document?.url
    ? `${API_BASE}${info.document.url}`
    : info.document_url
    ? `${API_BASE}${info.document_url}`
    : "";

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">My Profile</h1>
        <Link className="btn btn-ghost" to="/supplier">
          Back
        </Link>
      </div>

      {err && <div className="text-red-600">{err}</div>}

      <div className="grid gap-4">
        <div className="grid md:grid-cols-2 gap-3">
          <div>
            <label className="text-xs block mb-1">Email</label>
            <input className="input input-bordered w-full" value={email} disabled />
          </div>
          <div>
            <label className="text-xs block mb-1">Name</label>
            <input
              className="input input-bordered w-full"
              name="name"
              value={form.name}
              onChange={onChange}
            />
          </div>
          <div>
            <label className="text-xs block mb-1">Phone</label>
            <input
              className="input input-bordered w-full"
              name="phone_number"
              value={form.phone_number}
              onChange={onChange}
            />
          </div>
          <div>
            <label className="text-xs block mb-1">Company</label>
            <input
              className="input input-bordered w-full"
              name="company_name"
              value={form.company_name}
              onChange={onChange}
            />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs block mb-1">Address</label>
            <input
              className="input input-bordered w-full"
              name="address"
              value={form.address}
              onChange={onChange}
            />
          </div>
          <div>
            <label className="text-xs block mb-1">Supply category</label>
            <select
              className="select select-bordered w-full"
              name="supply_category"
              value={form.supply_category}
              onChange={onChange}
            >
              <option value="">-- Select --</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="text-xs opacity-70 mt-1">
              This controls the main category you supply.
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="text-xs block mb-1">Supplier document (PDF/IMG/DOC)</label>
            {docUrl ? (
              <div className="mb-2">
                <a className="link" href={docUrl} target="_blank" rel="noreferrer">
                  Open current document
                </a>
              </div>
            ) : null}
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
              className="file-input file-input-bordered w-full"
              onChange={(e) => setDocFile(e.target.files?.[0] || null)}
            />
            <div className="text-xs opacity-70 mt-1">
              Leave empty to keep current file. Max 15MB.
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button className="btn" onClick={save} disabled={busy}>
            Save changes
          </button>
          <Link className="btn btn-ghost" to="/supplier">
            Back
          </Link>
        </div>
      </div>

      {/* Details card */}
      <div className="border rounded-lg p-4">
        <div className="font-medium mb-2">Details</div>
        <div className="grid md:grid-cols-2 gap-y-2 text-sm">
          <div>
            <div className="text-gray-500 text-xs">Company</div>
            {info.company_name || "-"}
          </div>
          <div>
            <div className="text-gray-500 text-xs">Supply category</div>
            {info.supply_category || "-"}
          </div>
          <div>
            <div className="text-gray-500 text-xs">Document URL</div>
            {docUrl || "-"}
          </div>
          <div>
            <div className="text-gray-500 text-xs">Address</div>
            {info.address || "-"}
          </div>
          <div>
            <div className="text-gray-500 text-xs">NIC</div>
            {info.nic || "-"}
          </div>
          <div>
            <div className="text-gray-500 text-xs">Phone</div>
            {info.phone_number || "-"}
          </div>
        </div>
      </div>
    </div>
  );
}
