// frontend/src/context/SocketProvider.jsx
import { createContext, useEffect, useMemo } from "react";
import { makeSocket } from "../realtime/socket";
import { bus } from "../utils/bus";

export const SocketCtx = createContext(null);

export default function SocketProvider({ children, getToken, onNotify }) {
  const socket = useMemo(() => makeSocket(getToken), [getToken]);

  useEffect(() => {
    if (!socket) return;

    socket.connect();

    const fanout = (payload) => {
      const arr = Array.isArray(payload) ? payload : [payload];
      bus.emit("notify", arr);
      onNotify?.(arr);
    };

    socket.on("notification:new", fanout);
    socket.on("notify", fanout);

    return () => {
      socket.off("notification:new", fanout);
      socket.off("notify", fanout);
      socket.disconnect();
    };
  }, [socket, onNotify]);

  return <SocketCtx.Provider value={socket}>{children}</SocketCtx.Provider>;
}
