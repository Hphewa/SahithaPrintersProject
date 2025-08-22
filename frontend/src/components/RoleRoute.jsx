// src/components/RoleRoute.jsx
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { canonicalRole } from "../app/redirectByRole";

export default function RoleRoute({ allow = [], children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  const primary = canonicalRole(user?.primary);
  const allowed = (allow || []).map(canonicalRole);

  const ok = allowed.includes(primary);
  if (!ok) return <Navigate to="/" replace />;

  return children ?? <Outlet />;
}
