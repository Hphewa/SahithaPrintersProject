// frontend/src/pages/owner/WorkerEdit.jsx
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
    task_count: 0,
    profile_image: null, // file
  });

  const [email, setEmail] = useState("");
  const [currentPhoto, setCurrentPhoto] = useState("");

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
          task_count: data.task_count ?? 0,
        }));
        setEmail(data.person_id?.usermail || "");
        setCurrentPhoto(
          data.profile_image_path ? `http://localhost:5000${data.profile_image_path}` : ""
        );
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

  const onFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setForm((s) => ({ ...s, profile_image: file }));
  };

  const onSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr("");
    try {
      const fd = new FormData();
      fd.append("name", form.name);
      fd.append("worker_role", form.worker_role);
      fd.append("phone_number", form.phone_number);
      fd.append("address", form.address);
      fd.append("nic", form.nic);
      fd.append("task_count", String(form.task_count ?? 0));
      if (form.profile_image) fd.append("profile_image", form.profile_image);

      await api.put(`/api/users/workers/${id}`, fd);
      navigate("/owner/workers", { replace: true });
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setSaving(false);
    }
  };

  // Tailwind atoms (same as the softened Add Worker page)
  const inputBase =
    "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-800 outline-none " +
    "placeholder:text-slate-400 focus:ring-2 focus:ring-[#0B2A6B]/30 focus:border-[#0B2A6B]";
  const label = "mb-1 text-[11px] uppercase tracking-wide text-slate-600";
  const selectBase = inputBase;

  if (busy) {
    return (
      <div className="min-h-[60vh] grid place-items-center">
        <div className="text-[#0B2A6B] font-medium">Loading…</div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-10">
      {/* Title + subtle subtitle */}
      <div className="mb-4">
        <h2 className="text-3xl font-semibold text-[#0B2A6B]">Edit Worker</h2>
        <p className="mt-1 text-sm text-slate-500">Update worker details and profile photo.</p>
      </div>

      {/* Card */}
      <div className="rounded-2xl bg-white ring-1 ring-slate-200 shadow-md overflow-hidden">
        <div className="bg-slate-50 px-6 py-3 border-b border-slate-200 text-[#0B2A6B] font-medium">
          Worker details
        </div>

        {err ? (
          <div className="mx-6 my-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900">
            {err}
          </div>
        ) : null}

        <form onSubmit={onSave} className="p-6 space-y-5" autoComplete="off">
          {/* Top row: read-only email + current photo */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div>
              <div className={label}>Email</div>
              <div className="w-full rounded-xl bg-slate-50 px-3 py-2 text-slate-700 ring-1 ring-slate-200">
                {email || "-"}
              </div>
            </div>

            <div className="flex md:justify-end items-center">
              {currentPhoto ? (
                <img
                  src={currentPhoto}
                  alt="Profile"
                  className="h-20 w-20 rounded-full object-cover ring-4 ring-white shadow-[0_0_0_3px_rgba(11,42,107,0.7)]"
                />
              ) : (
                <div className="text-right text-xs text-slate-500 w-full">No current photo</div>
              )}
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Main form */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className={label}>Full name</div>
              <input
                className={inputBase}
                placeholder="Full name"
                name="name"
                value={form.name}
                onChange={onChange}
                required
              />
            </div>

            <div>
              <div className={label}>Role</div>
              <select
                className={selectBase}
                name="worker_role"
                value={form.worker_role}
                onChange={onChange}
              >
                {roleOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className={label}>Phone</div>
              <input
                className={inputBase}
                placeholder="07XXXXXXXX"
                name="phone_number"
                value={form.phone_number}
                onChange={onChange}
                inputMode="numeric"
                pattern="\d{10}"
              />
            </div>

            <div>
              <div className={label}>NIC</div>
              <input
                className={inputBase}
                placeholder="XXXXXXXXXV or XXXXXXXXXXXX"
                name="nic"
                value={form.nic}
                onChange={onChange}
              />
            </div>

            <div className="md:col-span-2">
              <div className={label}>Address</div>
              <input
                className={inputBase}
                placeholder="Address"
                name="address"
                value={form.address}
                onChange={onChange}
              />
            </div>

            <div>
              <div className={label}>Task count</div>
              <input
                className={inputBase}
                type="number"
                min={0}
                step={1}
                name="task_count"
                value={form.task_count}
                onChange={onChange}
                placeholder="0"
              />
            </div>

            <div>
              <div className={label}>Replace profile image (file)</div>
              <input
                className={inputBase}
                type="file"
                name="profile_image"
                accept="image/*"
                onChange={onFileChange}
              />
            </div>
          </div>

          {/* Actions (pill buttons) */}
          <div className="mt-2 flex justify-end gap-3">
            <button
              className="rounded-full bg-[#0B2A6B] px-5 py-2.5 text-white font-semibold shadow-sm hover:opacity-95 disabled:opacity-75"
              disabled={saving}
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
            <Link
              to="/owner/workers"
              className="rounded-full px-5 py-2.5 font-semibold text-[#0B2A6B] ring-1 ring-inset ring-[#0B2A6B] bg-white hover:bg-slate-50"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
