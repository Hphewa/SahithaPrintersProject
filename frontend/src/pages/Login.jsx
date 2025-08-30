// src/pages/Login.jsx
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { pathForRole } from "../app/redirectByRole";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const { data } = await api.post("/auth/login", { email, password });
      if (data?.user) {

        //  store token for axios interceptor
        if (data.token) localStorage.setItem("sp_token", data.token);
        //  (optional) keep user cached for helpers
        localStorage.setItem("sp_user", JSON.stringify(data.user));
        login(data.user);
        // use robust path resolver (handles 'OrderManager', 'order manager', etc.)
        navigate(pathForRole(data.user.primary, data.user.roles), { replace: true });
      } else {
        setErr("Unexpected response from server.");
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
        New customer? <Link className="link" to="/register/customer">Create an account</Link>
      </p>
    </div>
  );
}
