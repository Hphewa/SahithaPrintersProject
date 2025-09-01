import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { user } = useAuth();
  const location = useLocation();

  // Be tolerant while context hydrates: if we have a token, treat as authed.
  const hasToken =
    !!localStorage.getItem("sp_token") || !!localStorage.getItem("token");
  const isAuthed = !!user || hasToken;

  if (!isAuthed) {
    // Remember where the user was going (includes query like ?productId=...)
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  // Works for both <ProtectedRoute><Child/></ProtectedRoute> and <Route element={<ProtectedRoute/>}>
  return children ?? <Outlet />;
}
