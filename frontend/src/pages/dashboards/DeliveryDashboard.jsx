import { Link } from "react-router-dom";

export default function DeliveryDashboard() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h2 className="text-xl font-semibold mb-4">Delivery Dashboard</h2>

      <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
        <Link
          to="/delivery/my-deliveries"
          className="card bg-base-200 hover:bg-base-300 transition shadow-sm"
        >
          <div className="card-body">
            <div className="text-3xl">🚚</div>
            <div className="text-lg font-medium">My Deliveries</div>
            <p className="text-sm opacity-70">
              View, navigate, and update your assigned deliveries.
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
