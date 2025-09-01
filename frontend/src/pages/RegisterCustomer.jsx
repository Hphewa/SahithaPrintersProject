// src/pages/RegisterCustomer.jsx
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { pathForRole } from "../app/redirectByRole";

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
    navigate(pathForRole(user.primary, user.roles), { replace: true });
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
    <div className="max-w-lg mx-auto p-6 mt-10 border rounded-lg">
      <h2 className="text-xl font-semibold mb-4">Create customer account</h2>
      {err && <div className="text-red-600 mb-3">{err}</div>}

      <form onSubmit={onSubmit} className="grid gap-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            className="input input-bordered"
            placeholder="First name"
            name="first_name"
            value={form.first_name}
            onChange={onChange}
            required
          />
          <input
            className="input input-bordered"
            placeholder="Last name"
            name="last_name"
            value={form.last_name}
            onChange={onChange}
            required
          />
        </div>

        <input
          type="email"
          className="input input-bordered"
          placeholder="Email"
          name="email"
          value={form.email}
          onChange={onChange}
          required
        />

        <input
          type="password"
          className="input input-bordered"
          placeholder="Password (min 6 chars)"
          name="password"
          value={form.password}
          onChange={onChange}
          minLength={6}
          required
        />

        <input
          className="input input-bordered"
          placeholder="Phone number (optional)"
          name="phone_number"
          value={form.phone_number}
          onChange={onChange}
        />

        <button className="btn" disabled={busy}>
          {busy ? "Creating..." : "Create account"}
        </button>
      </form>

      <p className="text-sm mt-3">
        Already have an account? <Link className="link" to="/login">Log in</Link>
      </p>
    </div>
  );
}
