// src/pages/Login.jsx
import { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { pathForRole, canonicalRole } from "../app/redirectByRole";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);

    try {
      // NOTE: keep as "/auth/login" if your backend mounts auth at /auth.
      // If your server uses "/api/auth/login", change it here.
      const { data } = await api.post("/auth/login", { email, password });

      if (!data?.user) {
        setErr("Unexpected response from server (missing user).");
        return;
      }

      // Accept a few common token keys
      const token = data.token || data.accessToken || data.jwt;
      if (!token) {
        setErr("Login succeeded but token missing from response.");
        return;
      }

      // Persist for axios interceptor
      localStorage.setItem("sp_token", token);
      // (optional, harmless) also set "token" in case any legacy code reads it
      localStorage.setItem("token", token);

      // Persist the user (must include { primary, person_id, roles })
      localStorage.setItem("sp_user", JSON.stringify(data.user));

      // Clear cached customerId so helpers re-resolve it for THIS user
      localStorage.removeItem("customerId");

      // Set app auth context
      login(data.user);

      // Redirect
      const from = location.state?.from || "";
      const primary = canonicalRole(data.user.primary);

      if (from) {
        navigate(from, { replace: true });
      } else if (primary === "customer") {
        // Customers land on home (your customer quick actions live there)
        navigate("/", { replace: true });
      } else {
        // Everyone else -> role dashboard
        navigate(pathForRole(primary, data.user.roles), { replace: true });
      }
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto p-6 mt-10 border rounded-lg">
      <h2 className="text-xl font-semibold mb-4">Login</h2>
      {err && <div className="text-red-600 mb-3">{err}</div>}

      <form onSubmit={onSubmit} className="grid gap-3">
        <input
          type="email"
          className="input input-bordered"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          className="input input-bordered"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button className="btn" disabled={busy}>
          {busy ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <p className="text-sm mt-3">
        New customer?{" "}
        <Link className="link" to="/register/customer">
          Create an account
        </Link>
      </p>
    </div>
  );
}
