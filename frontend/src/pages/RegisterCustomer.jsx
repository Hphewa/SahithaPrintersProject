// src/pages/RegisterCustomer.jsx
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
// NOTE: we keep the import to avoid changing the rest of your codebase,
// even though we won't use pathForRole in this page anymore.
import { pathForRole } from "../app/redirectByRole";

/* --- Theme --- */
const NAVY = "#0B2A6B";
const BG = "#F3F5F8";

export default function RegisterCustomer() {
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
    phone_number: "",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const navigate = useNavigate();
  const { login } = useAuth();

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  };

  // ⬇️ Only change: after a successful sign-up/login, go to Home ("/")
  const persistAndRedirect = (user, token) => {
    // Persist token for axios interceptor
    localStorage.setItem("sp_token", token);
    localStorage.setItem("token", token); // optional legacy
    // Persist user payload
    localStorage.setItem("sp_user", JSON.stringify(user));
    // Clear cached customerId for this new account
    localStorage.removeItem("customerId");
    // Update auth context and go
    login(user);
    // 🔁 Redirect new customer to Home instead of /customer
    navigate("/", { replace: true });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);

    try {
      // NOTE: keep as "/auth/register/customer" if backend mounts there.
      const { data } = await api.post("/auth/register/customer", {
        email: form.email,
        password: form.password,
        first_name: form.first_name,
        last_name: form.last_name,
        phone_number: form.phone_number,
      });

      // If register already returns { user, token }, use it
      if (data?.user && (data.token || data.accessToken || data.jwt)) {
        const token = data.token || data.accessToken || data.jwt;
        persistAndRedirect(data.user, token);
        return;
      }

      // Otherwise, immediately log in to obtain a token
      const { data: l } = await api.post("/auth/login", {
        email: form.email,
        password: form.password,
      });

      if (!l?.user) {
        navigate("/login", { replace: true });
        return;
      }

      const token = l.token || l.accessToken || l.jwt;
      if (!token) {
        // worst case fallback
        navigate("/login", { replace: true });
        return;
      }

      persistAndRedirect(l.user, token);
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      <section className="max-w-xl mx-auto px-4 py-12">
        <div
          className="bg-white rounded-2xl shadow-sm border p-6 md:p-8"
          style={{ borderColor: "#E5EAF2" }}
        >
          <h2
            className="text-2xl md:text-3xl font-semibold mb-2"
            style={{ color: NAVY }}
          >
            Create customer account
          </h2>
          <p className="text-sm mb-4 text-slate-600">
            Join Sahitha Printers to place and track your orders.
          </p>

          {err && (
            <div
              className="rounded-xl px-3 py-2 text-sm mb-3"
              style={{ background: `${NAVY}10`, color: NAVY }}
            >
              {err}
            </div>
          )}

          <form onSubmit={onSubmit} className="grid gap-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                className="input input-bordered rounded-xl"
                style={{ borderColor: `${NAVY}33` }}
                placeholder="First name"
                name="first_name"
                value={form.first_name}
                onChange={onChange}
                required
              />
              <input
                className="input input-bordered rounded-xl"
                style={{ borderColor: `${NAVY}33` }}
                placeholder="Last name"
                name="last_name"
                value={form.last_name}
                onChange={onChange}
                required
              />
            </div>

            <input
              type="email"
              className="input input-bordered rounded-xl"
              style={{ borderColor: `${NAVY}33` }}
              placeholder="Email"
              name="email"
              value={form.email}
              onChange={onChange}
              required
            />

            <input
              type="password"
              className="input input-bordered rounded-xl"
              style={{ borderColor: `${NAVY}33` }}
              placeholder="Password (min 6 chars)"
              name="password"
              value={form.password}
              onChange={onChange}
              minLength={6}
              required
            />

            <input
              className="input input-bordered rounded-xl"
              style={{ borderColor: `${NAVY}33` }}
              placeholder="Phone number (optional)"
              name="phone_number"
              value={form.phone_number}
              onChange={onChange}
            />

            <button
              className="btn w-full rounded-full mt-2"
              style={{
                backgroundColor: NAVY,
                borderColor: NAVY,
                color: "#fff",
                height: 44,
              }}
              disabled={busy}
            >
              {busy ? "Creating..." : "Create account"}
            </button>
          </form>

          <p className="text-sm mt-4">
            Already have an account?{" "}
            <Link className="link" style={{ color: NAVY }} to="/login">
              Log in
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
