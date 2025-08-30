import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api from "../../services/api";

const roleOptions = ["designer", "worker", "delivery"];

export default function WorkerEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [form, setForm] = useState({
    name: "",
    worker_role: "worker",
    phone_number: "",
    address: "",
    nic: "",
    image_url: "",
    task_count: 0,           // NEW
    profile_image: null,     // NEW (File to upload)
  });
  const [email, setEmail] = useState("");
  const [currentPhoto, setCurrentPhoto] = useState(""); // NEW

  useEffect(() => {
    (async () => {
      setBusy(true);
      setErr("");
      try {
        const { data } = await api.get(`/api/users/workers/${id}`);
        setForm((s) => ({
          ...s,
          name: data.name || "",
          worker_role: data.worker_role || "worker",
          phone_number: data.phone_number || "",
          address: data.address || "",
          nic: data.nic || "",
          image_url: data.image_url || "",
          task_count: data.task_count ?? 0,     // NEW
        }));
        setEmail(data.person_id?.usermail || "");
        setCurrentPhoto(
          data.profile_image_path ? `http://localhost:5000${data.profile_image_path}` : ""
        ); // NEW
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

  const onFileChange = (e) => {               // NEW
    const file = e.target.files?.[0] || null;
    setForm((s) => ({ ...s, profile_image: file }));
  };

  const onSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr("");
    try {
      // CHANGED: use FormData for optional file + other fields
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (k === "profile_image") {
          if (v) fd.append("profile_image", v);
        } else {
          fd.append(k, v);
        }
      });

      await api.put(`/api/users/workers/${id}`, fd);
      navigate("/owner/workers", { replace: true });
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setSaving(false);
    }
  };

  if (busy) return <div className="max-w-xl mx-auto p-6">Loading…</div>;

  return (
    <div className="max-w-xl mx-auto p-6">
      <h2 className="text-xl font-semibold mb-2">Edit Worker</h2>
      {err && <div className="text-red-600 mb-3">{err}</div>}

      <div className="text-sm mb-4">
        Email: <span className="font-mono">{email}</span>
      </div>

      {/* NEW: show current photo if exists */}
      {currentPhoto && (
        <div className="mb-3">
          <img src={currentPhoto} alt="Profile" className="h-24 w-24 rounded-full object-cover" />
        </div>
      )}

      <form onSubmit={onSave} className="grid gap-3">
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
          placeholder="Image URL"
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
          placeholder="Task count"
        />

        {/* NEW: Replace profile image (optional) */}
        <input
          className="file-input file-input-bordered"
          type="file"
          name="profile_image"
          accept="image/*"
          onChange={onFileChange}
        />

        <div className="flex gap-2">
          <button className="btn" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </button>
          <Link className="btn btn-ghost" to="/owner/workers">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
