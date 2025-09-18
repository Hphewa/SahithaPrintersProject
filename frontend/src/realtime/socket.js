// frontend/src/realtime/socket.js
import { io } from "socket.io-client";
import { API_BASE } from "../services/api";

export function makeSocket(getToken) {
  return io(API_BASE, {
    autoConnect: false,
    auth: { token: getToken() },
    transports: ["websocket"],
  });
}
