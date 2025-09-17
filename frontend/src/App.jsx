// src/App.jsx
import Navbar from "./components/Navbar";
import AppRoutes from "./app/routes";
import { SocketProvider } from "./context/SocketContext";

export default function App() {
  return (
    <SocketProvider>
      <div className="min-h-screen bg-base-100 text-base-content">
        <Navbar />
        <AppRoutes />
      </div>
    </SocketProvider>
  );
}
