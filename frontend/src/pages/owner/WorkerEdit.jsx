// frontend/src/pages/owner/WorkerEdit.jsx
import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api from "../../services/api";

const roleOptions = ["designer", "worker", "delivery"];

/* -------- palette -------- */
const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";
const WHITE = "#FFFFFF";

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
    task_count: 0,           // kept
    profile_image: null,     // file (optional)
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
      // Build FormData (no image_url anymore)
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

  /* ---- styles ---- */
  const wrap = { maxWidth: 860, margin: "0 auto", padding: 16, background: SOFT, minHeight: "100vh" };
  const header = { marginBottom: 6, color: NAVY, fontWeight: 800, fontSize: 24, letterSpacing: 0.2 };
  const sub = { color: NAVY, opacity: 0.8, fontSize: 12, marginBottom: 12 };
  const card = {
    background: WHITE,
    border: `1px solid ${SOFT}`,
    borderRadius: 18,
    boxShadow: "0 18px 50px rgba(11,42,107,0.12)",
    overflow: "hidden",
  };
  const cardHead = {
    background: SOFT,
    padding: "14px 18px",
    borderBottom: `1px solid ${SOFT}`,
    color: NAVY,
    fontWeight: 750,
    letterSpacing: 0.2,
  };
  const body = { padding: 18, background: WHITE };
  const grid = { display: "grid", gap: 12 };
  const grid2 = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 };
  const label = { fontSize: 12, color: NAVY, opacity: 0.95, marginBottom: 6, fontWeight: 600 };
  const inputBase = {
    width: "100%",
    padding: "12px 12px",
    border: `1px solid ${NAVY}`,
    borderRadius: 12,
    background: WHITE,
    color: NAVY,
    fontWeight: 600,
    outline: "none",
  };
  const readonly = { ...inputBase, background: SOFT, borderColor: SOFT, fontWeight: 700 };
  const fileInput = { ...inputBase, padding: 8, cursor: "pointer" };
  const actions = { display: "flex", gap: 10, marginTop: 12, justifyContent: "flex-end" };
  const btn = {
    padding: "10px 14px",
    borderRadius: 12,
    fontWeight: 800,
    border: `1px solid ${NAVY}`,
    cursor: "pointer",
  };
  const btnPrimary = { ...btn, background: NAVY, color: WHITE, opacity: saving ? 0.75 : 1 };
  const btnGhost = { ...btn, background: WHITE, color: NAVY };
  const errBox = {
    margin: "12px 18px 0",
    padding: "10px 12px",
    borderRadius: 12,
    background: WHITE,
    border: `1px solid ${NAVY}`,
    color: NAVY,
    fontWeight: 650,
  };
  const divider = { height: 1, background: SOFT, margin: "14px 0" };
  const photoRing = { border: `3px solid ${WHITE}`, boxShadow: `0 0 0 3px ${NAVY}` };

  if (busy) {
    return (
      <div style={{ ...wrap, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: NAVY, fontWeight: 700 }}>Loading…</div>
      </div>
    );
  }

  return (
    <div style={wrap}>
      <h2 style={header}>Edit Worker</h2>
      <div style={sub}>Update worker details and profile photo</div>

      <div style={card}>
        <div style={cardHead}>Worker details</div>

        {err ? <div style={errBox}>{err}</div> : null}

        <form onSubmit={onSave} style={body}>
          {/* Top row: Read-only email & current photo */}
          <div style={{ ...grid2, alignItems: "center" }}>
            <div>
              <div style={label}>Email</div>
              <div style={readonly}>{email || "-"}</div>
            </div>

            {currentPhoto ? (
              <div style={{ display: "flex", alignItems: "center", gap: 12, justifyContent: "flex-end" }}>
                <img
                  src={currentPhoto}
                  alt="Profile"
                  style={{ height: 90, width: 90, objectFit: "cover", borderRadius: "50%", ...photoRing }}
                />
              </div>
            ) : (
              <div style={{ textAlign: "right", color: NAVY, opacity: 0.7, fontSize: 12 }}>No current photo</div>
            )}
          </div>

          <div style={divider} />

          {/* Main form */}
          <div style={grid}>
            <div style={grid2}>
              <div>
                <div style={label}>Full name</div>
                <input
                  style={inputBase}
                  placeholder="Full name"
                  name="name"
                  value={form.name}
                  onChange={onChange}
                  required
                />
              </div>

              <div>
                <div style={label}>Role</div>
                <select
                  style={inputBase}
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
            </div>

            <div style={grid2}>
              <div>
                <div style={label}>Phone</div>
                <input
                  style={inputBase}
                  placeholder="Phone"
                  name="phone_number"
                  value={form.phone_number}
                  onChange={onChange}
                />
              </div>

              <div>
                <div style={label}>NIC</div>
                <input
                  style={inputBase}
                  placeholder="NIC"
                  name="nic"
                  value={form.nic}
                  onChange={onChange}
                />
              </div>
            </div>

            <div>
              <div style={label}>Address</div>
              <input
                style={inputBase}
                placeholder="Address"
                name="address"
                value={form.address}
                onChange={onChange}
              />
            </div>

            <div style={grid2}>
              <div>
                <div style={label}>Task count</div>
                <input
                  style={inputBase}
                  type="number"
                  min={0}
                  name="task_count"
                  value={form.task_count}
                  onChange={onChange}
                  placeholder="0"
                />
              </div>

              <div>
                <div style={label}>Replace profile image (file)</div>
                <input
                  style={fileInput}
                  type="file"
                  name="profile_image"
                  accept="image/*"
                  onChange={onFileChange}
                />
              </div>
            </div>

            <div style={actions}>
              <button style={btnPrimary} disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
              </button>
              <Link to="/owner/workers" style={btnGhost}>
                Cancel
              </Link>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
