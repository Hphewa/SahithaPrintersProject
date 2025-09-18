import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import { SOCKET_URL } from "../services/api";

const SocketCtx = createContext(null);

export function SocketProvider({ children }) {
  // Use explicit SOCKET_URL (or API_BASE) – no import.meta
  const url = useMemo(() => (SOCKET_URL || "http://localhost:5000").replace(/\/$/, ""), []);

  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const s = io(url, {
      transports: ["websocket"],
      withCredentials: true,
    });
    setSocket(s);
    return () => s.close();
  }, [url]);

  return <SocketCtx.Provider value={socket}>{children}</SocketCtx.Provider>;
}

export function useSocket() {
  return useContext(SocketCtx);
}
