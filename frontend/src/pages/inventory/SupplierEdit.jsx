import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api from "../../services/api";

export default function SupplierEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [email, setEmail] = useState(""); // read-only from person
  const [form, setForm] = useState({
    name: "", company_name: "", phone_number: "", address: ""
  });

  useEffect(() => {
    (async () => {
      setBusy(true); setErr("");
      try {
        // Update API endpoint here
        const { data } = await api.get(`/api/users/suppliers/${id}`);
        setForm({
          name: data.name || "",
          company_name: data.company_name || "",
          phone_number: data.phone_number || "",
          address: data.address || "",
        });
        setEmail(data.person_id?.usermail || "");
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        setBusy(false);
      }
    })();
  }, [id]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  };

  const onSave = async (e) => {
    e.preventDefault();
    setSaving(true); setErr("");
    try {
      // Update API endpoint here
      await api.put(`/api/users/suppliers/${id}`, form);
      navigate("/inventory/suppliers", { replace: true });
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setSaving(false);
    }
  };

  if (busy) return <div className="max-w-xl mx-auto p-6">Loading…</div>;

  return (
    <div className="max-w-xl mx-auto p-6">
      <h2 className="text-xl font-semibold mb-2">Edit Supplier</h2>
      {err && <div className="text-red-600 mb-3">{err}</div>}
      <div className="text-sm mb-4">Email: <span className="font-mono">{email}</span></div>

      <form onSubmit={onSave} className="grid gap-3">
        <input className="input input-bordered" name="name" placeholder="Contact person name"
               value={form.name} onChange={onChange} required />
        <input className="input input-bordered" name="company_name" placeholder="Company name"
               value={form.company_name} onChange={onChange} required />
        <input className="input input-bordered" name="phone_number" placeholder="Phone"
               value={form.phone_number} onChange={onChange} />
        <input className="input input-bordered" name="address" placeholder="Address"
               value={form.address} onChange={onChange} />

        <div className="flex gap-2">
          <button className="btn" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
          <Link className="btn btn-ghost" to="/inventory/suppliers">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
