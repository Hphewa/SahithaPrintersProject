import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Example: <RoleRoute allow={["owner","order_manager"]} />
export default function RoleRoute({ allow = [] }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  const primary = (user?.primary || "").toLowerCase();
  const ok = allow.map(a => a.toLowerCase()).includes(primary);
  return ok ? <Outlet /> : <Navigate to="/" replace />;
}
