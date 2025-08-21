import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../../services/api";

export default function SupplierCreate() {
  const [form, setForm] = useState({
    email: "", password: "", name: "", company_name: "",
    phone_number: "", address: ""
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const navigate = useNavigate();

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      await api.post("/auth/register/supplier", form);
      navigate("/inventory/suppliers", { replace: true });
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto p-6">
      <h2 className="text-xl font-semibold mb-4">Add Supplier</h2>
      {err && <div className="text-red-600 mb-3">{err}</div>}

      <form onSubmit={onSubmit} className="grid gap-3">
        <input className="input input-bordered" name="name" placeholder="Contact person name"
               value={form.name} onChange={onChange} required />
        <input className="input input-bordered" name="company_name" placeholder="Company name"
               value={form.company_name} onChange={onChange} required />
        <input className="input input-bordered" type="email" name="email" placeholder="Email"
               value={form.email} onChange={onChange} required />
        <input className="input input-bordered" type="password" name="password"
               placeholder="Password (min 6)" value={form.password}
               onChange={onChange} minLength={6} required />
        <input className="input input-bordered" name="phone_number" placeholder="Phone"
               value={form.phone_number} onChange={onChange} />
        <input className="input input-bordered" name="address" placeholder="Address"
               value={form.address} onChange={onChange} />

        <div className="flex gap-2">
          <button className="btn" disabled={busy}>{busy ? "Creating…" : "Create"}</button>
          <Link className="btn btn-ghost" to="/inventory/suppliers">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
