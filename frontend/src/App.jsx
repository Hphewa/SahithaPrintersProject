// frontend/src/App.jsx
import SocketProvider from "./context/SocketProvider";
import { bus } from "./utils/bus";            // ✅ singleton
import ToastHub from "./components/ToastHub";
import Navbar from "./components/Navbar";
import AppRoutes from "./app/routes";
import { SocketProvider } from "./context/SocketContext";

function getToken() {
  return localStorage.getItem("token") || localStorage.getItem("sp_token") || "";
}

export default function App() {
  return (

    <SocketProvider getToken={getToken}>

      <div className="min-h-screen bg-base-100 text-base-content">
        <Navbar />
        <AppRoutes />
      </div>


      {/* Toasts listen to the same singleton bus */}
      <ToastHub bus={bus} />

    </SocketProvider>
  );
}
