import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../../services/api";

const roleOptions = ["designer", "worker", "delivery"];

export default function WorkerCreate() {
  const [form, setForm] = useState({
    name: "",
    worker_role: "worker",
    email: "",
    password: "",
    phone_number: "",
    address: "",
    nic: "",
    image_url: "",
    task_count: 0,            // NEW
    profile_image: null,      // NEW (File)
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const navigate = useNavigate();

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  };

  const onFileChange = (e) => {               // NEW
    const file = e.target.files?.[0] || null;
    setForm((s) => ({ ...s, profile_image: file }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      // CHANGED: send multipart/form-data
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (k === "profile_image") {
          if (v) fd.append("profile_image", v);
        } else {
          fd.append(k, v);
        }
      });

      await api.post("/auth/register/worker", fd); // let axios set the header
      navigate("/owner/workers", { replace: true });
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto p-6">
      <h2 className="text-xl font-semibold mb-4">Add Worker</h2>
      {err && <div className="text-red-600 mb-3">{err}</div>}

      <form onSubmit={onSubmit} className="grid gap-3">
        <input
          className="input input-bordered"
          placeholder="Full name"
          name="name"
          value={form.name}
          onChange={onChange}
          required
        />

        <select
          className="select select-bordered"
          name="worker_role"
          value={form.worker_role}
          onChange={onChange}
        >
          {roleOptions.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>

        <input
          className="input input-bordered"
          type="email"
          placeholder="Email"
          name="email"
          value={form.email}
          onChange={onChange}
          required
        />

        <input
          className="input input-bordered"
          type="password"
          placeholder="Password (min 6)"
          name="password"
          value={form.password}
          onChange={onChange}
          minLength={6}
          required
        />

        <input
          className="input input-bordered"
          placeholder="Phone"
          name="phone_number"
          value={form.phone_number}
          onChange={onChange}
        />

        <input
          className="input input-bordered"
          placeholder="Address"
          name="address"
          value={form.address}
          onChange={onChange}
        />

        <input
          className="input input-bordered"
          placeholder="NIC"
          name="nic"
          value={form.nic}
          onChange={onChange}
        />

        <input
          className="input input-bordered"
          placeholder="Image URL (optional)"
          name="image_url"
          value={form.image_url}
          onChange={onChange}
        />

        {/* NEW: Task count */}
        <input
          className="input input-bordered"
          type="number"
          min={0}
          name="task_count"
          value={form.task_count}
          onChange={onChange}
          placeholder="Task count (default 0)"
        />

        {/* NEW: Profile image file */}
        <input
          className="file-input file-input-bordered"
          type="file"
          name="profile_image"
          accept="image/*"
          onChange={onFileChange}
        />

        <div className="flex gap-2 mt-2">
          <button className="btn" disabled={busy}>
            {busy ? "Creating…" : "Create"}
          </button>
          <Link className="btn btn-ghost" to="/owner/workers">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
