// OrderManagerDashboard.jsx
import { Link } from "react-router-dom";  // <-- add this

export default function OrderManagerDashboard() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      Order Manager Dashboard
      <div className="max-w-5xl mx-auto p-6 grid gap-6">
        {/* existing cards ... */}

        <Link
          to="/order-manager/quotations"
          className="block border rounded-lg p-4 hover:shadow-md transition"
        >
          <div className="font-semibold">Customers Quotations</div>
          <div className="text-sm text-gray-600">
            Review requests, set status and generate final prices.
          </div>
        </Link>

        <Link to="/order-manager/orders" className="block border rounded p-4 hover:bg-gray-50">
  <div className="font-semibold">Orders</div>
  <div className="text-sm text-gray-600">Review payments and move jobs through stages.</div>
</Link>


      </div>
    </div>
  );
}
