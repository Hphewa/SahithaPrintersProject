// frontend/src/App.jsx
import LegacySocketProvider from "./context/SocketProvider"; // aliased to avoid name clash
import { bus } from "./utils/bus";
import ToastHub from "./components/ToastHub";
import Navbar from "./components/Navbar";
import AppRoutes from "./app/routes";
import { SocketProvider } from "./context/SocketContext";   // keep this name

function getToken() {
  return localStorage.getItem("token") || localStorage.getItem("sp_token") || "";
}

export default function App() {
  const token = getToken();

  return (
    // App-wide socket context
    <SocketProvider token={token}>
      {/* If you still need the old provider, keep it nested and ALIASED */}
      <LegacySocketProvider getToken={getToken}>
        <div className="min-h-screen bg-base-100 text-base-content">
          <Navbar />
          <AppRoutes />
        </div>

        {/* Toasts listen to the same singleton bus */}
        <ToastHub bus={bus} />
      </LegacySocketProvider>
    </SocketProvider>
  );
}
