import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { pathForRole } from "../app/redirectByRole";
// at top




export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const goDashboard = () => {
    const p = pathForRole(user?.primary, user?.roles);
    navigate(p);
  };

  return (
    <nav className="border-b bg-white/80 backdrop-blur">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-3">
        <Link to="/" className="font-semibold">Sahitha Printers</Link>
       
        <div className="ml-auto flex items-center gap-2">
          {!user ? (
            <>
              <Link className="btn btn-sm" to="/login">Login</Link>
            </>
          ) : (
            <>
              <Link className="btn btn-sm" to="/account/profile">Profile</Link>
              <button className="btn btn-sm" onClick={goDashboard}>Dashboard</button>


              <button
                className="btn btn-sm"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
              >
                Logout
              </button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
