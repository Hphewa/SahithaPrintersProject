// frontend/src/pages/dashboards/CustomerDashboard.jsx
import { Link } from "react-router-dom";

export default function CustomerDashboard() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Customer Dashboard</h1>

      {/* Grid for dashboard cards */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {/* My Quotations card */}
        <Link
          to="/customer/quotations"
          className="block rounded-xl border border-gray-200 p-5 hover:shadow-md transition"
        >
          <div className="text-lg font-semibold">My Quotations</div>
          <div className="text-sm text-gray-600 mt-1">
            View requests, statuses and prices. Create a new quotation.
          </div>
        </Link>

        <Link to="/customer/orders" className="block border rounded p-4 hover:bg-gray-50">
  <div className="font-semibold">My Orders</div>
  <div className="text-sm text-gray-600">Track statuses, payments, delivery/pickup.</div>
</Link>


        {/* You can add more cards here in the same style */}
      </div>
    </div>
  );
}
