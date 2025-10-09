// frontend/src/pages/owner/WorkerCreate.jsx
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../../services/api";

const roleOptions = ["designer", "worker", "delivery"];

/* -------- palette -------- */
const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";
const WHITE = "#FFFFFF";

/* ---------- tiny validators ---------- */
const isNonEmpty = (s = "") => String(s).trim().length > 0;
const isName = (s = "") => String(s).trim().length >= 2;

const isEmail = (s = "") => {
  const t = String(s).trim();
  // rely on input[type=email] too; this is a light extra check
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
};

const isStrongPwd = (s = "") => {
  // Your requirement says min 6 — add at least one digit to avoid super-weak passwords
  return String(s).length >= 6 && /\d/.test(s);
};

const isPhone10 = (s = "") => {
  // 10 consecutive digits (e.g., 07xxxxxxxx)
  return /^\d{10}$/.test(String(s).trim());
};

const isSriLankaNIC = (s = "") => {
  const v = String(s).trim().toUpperCase();
  // Old: 9 digits + 'V'/'X', New: 12 digits
  return /^(\d{9}[VX]|\d{12})$/.test(v);
};

const isNonNegInt = (v) => Number.isInteger(Number(v)) && Number(v) >= 0;

const isImageFile = (f) => !!f && /^image\//.test(f.type);
const underSize = (f, mb = 5) => !!f && f.size <= mb * 1024 * 1024;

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
  const [fieldErr, setFieldErr] = useState({});
  const navigate = useNavigate();

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
    setFieldErr((fe) => ({ ...fe, [name]: "" })); // clear field error as user types
  };
  const onFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setForm((s) => ({ ...s, profile_image: file }));
    setFieldErr((fe) => ({ ...fe, profile_image: "" }));
  };

  function validate() {
    const fe = {};

    if (!isName(form.name)) fe.name = "Enter at least 2 characters.";
    if (!roleOptions.includes(form.worker_role))
      fe.worker_role = "Choose a valid role.";

    if (!isEmail(form.email)) fe.email = "Enter a valid email.";
    if (!isStrongPwd(form.password))
      fe.password = "Password must be at least 6 characters and include a number.";

    if (isNonEmpty(form.phone_number) && !isPhone10(form.phone_number))
      fe.phone_number = "Enter a 10-digit mobile number (e.g., 07XXXXXXXX).";

    if (isNonEmpty(form.nic) && !isSriLankaNIC(form.nic))
      fe.nic = "NIC must be 9 digits + V/X or 12 digits.";

    if (!isNonNegInt(form.task_count))
      fe.task_count = "Task count must be a non-negative integer.";

    if (form.profile_image) {
      if (!isImageFile(form.profile_image)) fe.profile_image = "File must be an image.";
      else if (!underSize(form.profile_image, 5)) fe.profile_image = "Max file size is 5MB.";
    }

    setFieldErr(fe);
    return Object.keys(fe).length === 0;
  }

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");

    if (!validate()) return; // stop if client checks fail

    setBusy(true);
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

  /* ---- styles (unchanged) ---- */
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
  const inputError = { ...inputBase, borderColor: "#DC2626" };
  const hint = { color: "#DC2626", fontSize: 12, marginTop: 6 };
  const fileInput = { ...inputBase, padding: 8, cursor: "pointer" };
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

        <form onSubmit={onSubmit} style={body} noValidate>
          <div style={grid}>
            <div style={grid2}>
              <div>
                <div style={label}>Full name</div>
                <input
                  style={fieldErr.name ? inputError : inputBase}
                  placeholder="Full name"
                  name="name"
                  value={form.name}
                  onChange={onChange}
                  required
                  minLength={2}
                />
                {fieldErr.name && <div style={hint}>{fieldErr.name}</div>}
              </div>

              <div>
                <div style={label}>Role</div>
                <select
                  style={fieldErr.worker_role ? inputError : inputBase}
                  name="worker_role"
                  value={form.worker_role}
                  onChange={onChange}
                  required
                >
                  {roleOptions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                {fieldErr.worker_role && <div style={hint}>{fieldErr.worker_role}</div>}
              </div>
            </div>

            <div style={grid2}>
              <div>
                <div style={label}>Email</div>
                <input
                  style={fieldErr.email ? inputError : inputBase}
                  type="email"
                  placeholder="Email"
                  name="email"
                  value={form.email}
                  onChange={onChange}
                  required
                />
                {fieldErr.email && <div style={hint}>{fieldErr.email}</div>}
              </div>

              <div>
                <div style={label}>Password (min 6)</div>
                <input
                  style={fieldErr.password ? inputError : inputBase}
                  type="password"
                  placeholder="Password"
                  name="password"
                  value={form.password}
                  onChange={onChange}
                  minLength={6}
                  required
                />
                {fieldErr.password && <div style={hint}>{fieldErr.password}</div>}
              </div>
            </div>

            <div style={grid2}>
              <div>
                <div style={label}>Phone</div>
                <input
                  style={fieldErr.phone_number ? inputError : inputBase}
                  placeholder="07XXXXXXXX"
                  name="phone_number"
                  value={form.phone_number}
                  onChange={onChange}
                  inputMode="numeric"
                  pattern="\d{10}"
                />
                {fieldErr.phone_number && <div style={hint}>{fieldErr.phone_number}</div>}
              </div>

              <div>
                <div style={label}>NIC</div>
                <input
                  style={fieldErr.nic ? inputError : inputBase}
                  placeholder="XXXXXXXXXV or XXXXXXXXXXXX"
                  name="nic"
                  value={form.nic}
                  onChange={onChange}
                />
                {fieldErr.nic && <div style={hint}>{fieldErr.nic}</div>}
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
                  style={fieldErr.task_count ? inputError : inputBase}
                  type="number"
                  min={0}
                  step={1}
                  name="task_count"
                  value={form.task_count}
                  onChange={onChange}
                  placeholder="0"
                />
                {fieldErr.task_count && <div style={hint}>{fieldErr.task_count}</div>}
              </div>

              <div>
                <div style={label}>Profile image (file)</div>
                <input
                  style={fieldErr.profile_image ? inputError : fileInput}
                  type="file"
                  name="profile_image"
                  accept="image/*"
                  onChange={onFileChange}
                />
                {fieldErr.profile_image && <div style={hint}>{fieldErr.profile_image}</div>}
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
