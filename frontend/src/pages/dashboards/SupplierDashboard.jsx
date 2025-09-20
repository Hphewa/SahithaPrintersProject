import { Link } from "react-router-dom";
import SupplyCalendarMini from "../../components/SupplyCalendarMini";

export default function SupplierDashboard() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h2 className="text-xl font-semibold mb-4">Supplier Dashboard</h2>

      <div className="rounded border p-6 bg-white">
        <p className="mb-4 text-sm text-gray-700">
          View and manage orders placed by the inventory manager to your company.
        </p>
        <Link to="/supplier/supply-orders" className="btn btn-primary">
          New / My Orders
        </Link>
      </div>

      <div className="mt-6">
        <h3 className="text-lg font-medium mb-2">Raw Material Calendar</h3>
        <SupplyCalendarMini role="supplier" />
      </div>
    </div>
  );
}

