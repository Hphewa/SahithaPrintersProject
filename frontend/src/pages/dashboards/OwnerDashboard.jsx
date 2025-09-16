// frontend/src/pages/dashboards/OwnerDashboard.jsx
import { Link } from "react-router-dom";
import CompletedOrdersCard from "../owner/widgets/CompletedOrdersCard";

export default function OwnerHome() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h2 className="text-xl font-semibold mb-4">Owner Dashboard</h2>

      <div className="grid gap-4">
        <Link to="/owner/workers" className="btn btn-block">
          Manage Workers
        </Link>

        <Link to="/owner/confirm-orders" className="btn btn-block btn-primary">
          Confirm Orders
        </Link>

        {/* Task Report entry */}
        <Link to="/owner/task-report" className="btn btn-block">
          Task Report
        </Link>

        <Link to="/owner/deliveries" className="card bg-base-200 hover:bg-base-300">
          <div className="card-body">
            <div className="text-lg font-medium">Delivery Orders</div>
            <div className="text-sm opacity-70">Manage assigned deliveries</div>
          </div>
        </Link>

        <CompletedOrdersCard />
      </div>
    </div>
  );
}
