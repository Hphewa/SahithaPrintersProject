// frontend/src/pages/owner/WorkerCreate.jsx
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../../services/api";

const roleOptions = ["designer", "worker", "delivery"];

/* -------- palette -------- */
const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";
const WHITE = "#FFFFFF";

export default function WorkerCreate() {
  const [form, setForm] = useState({
    name: "",
    worker_role: "worker",
    email: "",
    password: "",
    phone_number: "",
    address: "",
    nic: "",
    task_count: 0,
    profile_image: null, // file
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const navigate = useNavigate();

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  };
  const onFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setForm((s) => ({ ...s, profile_image: file }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const fd = new FormData();
      // append only existing keys (no image_url)
      Object.entries(form).forEach(([k, v]) => {
        if (k === "profile_image") {
          if (v) fd.append("profile_image", v);
        } else {
          fd.append(k, v);
        }
      });

      await api.post("/auth/register/worker", fd);
      navigate("/owner/workers", { replace: true });
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setBusy(false);
    }
  };

  /* ---- styles ---- */
  const wrap = { maxWidth: 760, margin: "0 auto", padding: 16 };
  const header = { marginBottom: 12, color: NAVY, fontWeight: 800, fontSize: 22 };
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
    fontWeight: 700,
  };
  const body = { padding: 18, background: WHITE };
  const grid = { display: "grid", gap: 12 };
  const grid2 = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 };
  const label = { fontSize: 12, color: NAVY, opacity: 0.8, marginBottom: 6 };
  const inputBase = {
    width: "100%",
    padding: "10px 12px",
    border: `1px solid ${NAVY}`,
    borderRadius: 10,
    background: WHITE,
    color: NAVY,
    fontWeight: 600,
    outline: "none",
  };
  const fileInput = {
    ...inputBase,
    padding: 8,
    cursor: "pointer",
  };
  const actions = { display: "flex", gap: 10, marginTop: 8, justifyContent: "flex-end" };
  const btn = {
    padding: "10px 14px",
    borderRadius: 10,
    fontWeight: 700,
    border: `1px solid ${NAVY}`,
    cursor: "pointer",
  };
  const btnPrimary = { ...btn, background: NAVY, color: WHITE, opacity: busy ? 0.75 : 1 };
  const btnGhost = { ...btn, background: WHITE, color: NAVY };
  const errBox = {
    margin: "0 18px 12px",
    padding: "10px 12px",
    borderRadius: 10,
    background: WHITE,
    border: `1px solid ${NAVY}`,
    color: NAVY,
    fontWeight: 600,
  };

  return (
    <div style={wrap}>
      <h2 style={header}>Add Worker</h2>

      <div style={card}>
        <div style={cardHead}>Worker details</div>

        {err ? <div style={errBox}>{err}</div> : null}

        <form onSubmit={onSubmit} style={body}>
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
                <div style={label}>Email</div>
                <input
                  style={inputBase}
                  type="email"
                  placeholder="Email"
                  name="email"
                  value={form.email}
                  onChange={onChange}
                  required
                />
              </div>

              <div>
                <div style={label}>Password (min 6)</div>
                <input
                  style={inputBase}
                  type="password"
                  placeholder="Password"
                  name="password"
                  value={form.password}
                  onChange={onChange}
                  minLength={6}
                  required
                />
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
                <div style={label}>Task count (default 0)</div>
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
                <div style={label}>Profile image (file)</div>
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
              <button style={btnPrimary} disabled={busy}>
                {busy ? "Creating…" : "Create"}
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
