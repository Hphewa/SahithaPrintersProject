// frontend/src/pages/owner/WorkerCreate.jsx
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../../services/api";

const roleOptions = ["designer", "worker", "delivery"];

/* ---------- validators ---------- */
const isNonEmpty = (s = "") => String(s).trim().length > 0;
const isName = (s = "") => String(s).trim().length >= 2;
const isEmail = (s = "") => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s).trim());
const isStrongPwd = (s = "") => String(s).length >= 6 && /\d/.test(s);
const isPhone10 = (s = "") => /^\d{10}$/.test(String(s).trim());
const isSriLankaNIC = (s = "") => /^(\d{9}[VX]|\d{12})$/i.test(String(s).trim());
const isNonNegInt = (v) => Number.isInteger(Number(v)) && Number(v) >= 0;
const isImageFile = (f) => !!f && /^image\//.test(f.type);
const underSize = (f, mb = 5) => !!f && f.size <= mb * 1024 * 1024;

export default function WorkerCreate() {
  const [form, setForm] = useState({
    name: "",
    worker_role: "",           // start BLANK
    email: "",
    password: "",
    phone_number: "",
    address: "",
    nic: "",
    task_count: 0,             // read-only
    profile_image: null,
  });

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [fieldErr, setFieldErr] = useState({});
  const navigate = useNavigate();

  const onChange = (e) => {
    const { name, value } = e.target;
    if (name === "task_count") return; // safeguard
    setForm((s) => ({ ...s, [name]: value }));
    setFieldErr((fe) => ({ ...fe, [name]: "" }));
  };

  const onFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setForm((s) => ({ ...s, profile_image: file }));
    setFieldErr((fe) => ({ ...fe, profile_image: "" }));
  };

  function validate() {
    const fe = {};
    if (!isName(form.name)) fe.name = "Enter at least 2 characters.";
    if (!form.worker_role || !roleOptions.includes(form.worker_role))
      fe.worker_role = "Please choose a role.";
    if (!isEmail(form.email)) fe.email = "Enter a valid email.";
    if (!isStrongPwd(form.password)) fe.password = "Min 6 chars and include a number.";
    if (isNonEmpty(form.phone_number) && !isPhone10(form.phone_number))
      fe.phone_number = "Enter a 10-digit mobile number (07XXXXXXXX).";
    if (isNonEmpty(form.nic) && !isSriLankaNIC(form.nic))
      fe.nic = "NIC must be 9 digits + V/X or 12 digits.";
    if (!isNonNegInt(form.task_count)) fe.task_count = "Must be a non-negative integer.";
    if (form.profile_image) {
      if (!isImageFile(form.profile_image)) fe.profile_image = "File must be an image.";
      else if (!underSize(form.profile_image, 5)) fe.profile_image = "Max size is 5MB.";
    }
    setFieldErr(fe);
    return Object.keys(fe).length === 0;
  }

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!validate()) return;

    setBusy(true);
    try {
      const fd = new FormData();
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

  /* ---- Tailwind atoms ---- */
  const inputBase =
    "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-800 outline-none " +
    "placeholder:text-slate-400 focus:ring-2 focus:ring-[#0B2A6B]/30 focus:border-[#0B2A6B]";
  const inputError =
    "w-full rounded-xl border border-red-500 bg-white px-3 py-2 text-slate-800 outline-none " +
    "placeholder:text-slate-400 focus:ring-2 focus:ring-red-300";
  const label =
    "mb-1 text-[11px] uppercase tracking-wide text-slate-600";

  const selectClass = (hasError, hasValue) =>
    `${hasError ? inputError : inputBase} ${!hasValue ? "text-slate-400" : "text-slate-800"}`;

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-10">
      {/* Page title + subtitle (lighter, like dashboard) */}
      <div className="mb-4">
        <h2 className="text-3xl font-semibold text-[#0B2A6B]">Add Worker</h2>
        <p className="mt-1 text-sm text-slate-500">
          Quick form to add a new team member.
        </p>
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

        <form onSubmit={onSubmit} className="p-6 space-y-4" autoComplete="off">
          {/* Row 1 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className={label}>Full name</div>
              <input
                className={fieldErr.name ? inputError : inputBase}
                placeholder="Full name"
                name="name"
                value={form.name}
                onChange={onChange}
                minLength={2}
                required
                autoComplete="off"
                autoCapitalize="words"
              />
              {fieldErr.name && <p className="mt-1 text-xs text-red-600">{fieldErr.name}</p>}
            </div>

            <div>
              <div className={label}>Role</div>
              <select
                className={selectClass(!!fieldErr.worker_role, !!form.worker_role)}
                name="worker_role"
                value={form.worker_role}
                onChange={onChange}
                required
              >
                <option value="" disabled>
                  Select role…
                </option>
                {roleOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              {fieldErr.worker_role && <p className="mt-1 text-xs text-red-600">{fieldErr.worker_role}</p>}
            </div>
          </div>

          {/* Row 2 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className={label}>Email</div>
              <input
                className={fieldErr.email ? inputError : inputBase}
                type="email"
                placeholder="Email"
                name="email"
                value={form.email}
                onChange={onChange}
                required
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                inputMode="email"
              />
              {fieldErr.email && <p className="mt-1 text-xs text-red-600">{fieldErr.email}</p>}
            </div>

            <div>
              <div className={label}>Password (min 6)</div>
              <input
                className={fieldErr.password ? inputError : inputBase}
                type="password"
                placeholder="Password"
                name="password"
                value={form.password}
                onChange={onChange}
                minLength={6}
                required
                autoComplete="new-password"
              />
              {fieldErr.password && <p className="mt-1 text-xs text-red-600">{fieldErr.password}</p>}
            </div>
          </div>

          {/* Row 3 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className={label}>Phone</div>
              <input
                className={fieldErr.phone_number ? inputError : inputBase}
                placeholder="07XXXXXXXX"
                name="phone_number"
                value={form.phone_number}
                onChange={onChange}
                inputMode="numeric"
                pattern="\d{10}"
                autoComplete="off"
              />
              {fieldErr.phone_number && <p className="mt-1 text-xs text-red-600">{fieldErr.phone_number}</p>}
            </div>

            <div>
              <div className={label}>NIC</div>
              <input
                className={fieldErr.nic ? inputError : inputBase}
                placeholder="XXXXXXXXXV or XXXXXXXXXXXX"
                name="nic"
                value={form.nic}
                onChange={onChange}
                autoComplete="off"
              />
              {fieldErr.nic && <p className="mt-1 text-xs text-red-600">{fieldErr.nic}</p>}
            </div>
          </div>

          {/* Address */}
          <div>
            <div className={label}>Address</div>
            <input
              className={inputBase}
              placeholder="Address"
              name="address"
              value={form.address}
              onChange={onChange}
              autoComplete="off"
            />
          </div>

          {/* Row 4 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className={label}>Task count (default 0)</div>
              <input
                className={`${fieldErr.task_count ? inputError : inputBase} bg-slate-50 cursor-not-allowed`}
                type="number"
                min={0}
                step={1}
                name="task_count"
                value={form.task_count}
                readOnly
                title="Task count is set automatically"
                onWheel={(e) => e.currentTarget.blur()}
                tabIndex={-1}
              />
              {fieldErr.task_count && <p className="mt-1 text-xs text-red-600">{fieldErr.task_count}</p>}
            </div>

            <div>
              <div className={label}>Profile image (file)</div>
              <input
                className={fieldErr.profile_image ? inputError : inputBase}
                type="file"
                name="profile_image"
                accept="image/*"
                onChange={onFileChange}
              />
              {fieldErr.profile_image && <p className="mt-1 text-xs text-red-600">{fieldErr.profile_image}</p>}
            </div>
          </div>

          {/* Actions (pill buttons like dashboard) */}
          <div className="mt-2 flex justify-end gap-3">
            <button
              className="rounded-full bg-[#0B2A6B] px-5 py-2.5 text-white font-semibold shadow-sm hover:opacity-95 disabled:opacity-75"
              disabled={busy}
            >
              {busy ? "Creating…" : "Create"}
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
