import { io } from "socket.io-client";
import { API_BASE } from "./api";

let socket = null;

function getToken() {
  // your axios interceptor already uses token/sp_token, so mirror that here
  return localStorage.getItem("sp_token") || localStorage.getItem("token") || "";
}

export function connectSocket() {
  if (socket) return socket;
  socket = io(API_BASE, {
    transports: ["websocket"],
    autoConnect: false,
    auth: { token: getToken() },
  });
  socket.connect();
  return socket;
}

export function onSocket(event, handler) {
  if (!socket) connectSocket();
  socket.on(event, handler);
}

export function offSocket(event, handler) {
  if (socket) socket.off(event, handler);
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
