import { createContext, useContext, useEffect, useMemo, useState } from "react";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  // load from localStorage on first mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem("sp_user");
      if (raw) setUser(JSON.parse(raw));
    } catch {}
  }, []);

  const login = (u) => {
    setUser(u);
    localStorage.setItem("sp_user", JSON.stringify(u));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("sp_user");
  };

  const value = useMemo(() => ({ user, login, logout }), [user]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
