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
      const { data } = await api.post("/auth/login", { email, password });

      if (!data?.user) {
        setErr("Unexpected response from server (missing user).");
        return;
      }

      const token = data.token || data.accessToken || data.jwt;
      if (!token) {
        setErr("Login succeeded but token missing from response.");
        return;
      }

      localStorage.setItem("sp_token", token);
      localStorage.setItem("token", token);
      localStorage.setItem("sp_user", JSON.stringify(data.user));
      localStorage.removeItem("customerId");

      login(data.user);

      const from = location.state?.from || "";
      const primary = canonicalRole(data.user.primary);

      if (from) {
        navigate(from, { replace: true });
      } else if (primary === "customer") {
        navigate("/", { replace: true });
      } else {
        navigate(pathForRole(primary, data.user.roles), { replace: true });
      }
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex justify-center items-center min-h-screen bg-[#F3F5F8]">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl shadow-lg">
        <h2 className="text-2xl font-bold text-center text-[#001f54] mb-6">
          Login
        </h2>
        {err && <div className="text-red-600 mb-3 text-center">{err}</div>}

        <form onSubmit={onSubmit} className="grid gap-4">
          <input
            type="email"
            className="input input-bordered w-full rounded-lg px-4 py-2 border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#001f54]"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            className="input input-bordered w-full rounded-lg px-4 py-2 border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#001f54]"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button
            className="w-full bg-[#001f54] text-white py-2 rounded-lg font-semibold hover:bg-[#002a75] transition"
            disabled={busy}
          >
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="text-sm mt-4 text-center">
          New customer?{" "}
          <Link className="text-[#001f54] font-medium hover:underline" to="/register/customer">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
