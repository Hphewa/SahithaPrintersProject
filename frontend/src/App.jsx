import Navbar from "./components/Navbar";
import AppRoutes from "./app/routes";

export default function App() {
  return (
    <div className="min-h-screen bg-base-100 text-base-content">
      <Navbar />
      <AppRoutes />
    </div>
  );
}
