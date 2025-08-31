import { Link } from "react-router-dom";

export default function OwnerHome() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h2 className="text-xl font-semibold mb-4">Owner Dashboard</h2>

      <div className="grid gap-4">
        <Link to="/owner/workers" className="btn btn-block">Manage Workers</Link>
        <Link to="/owner/confirm-orders" className="btn btn-block btn-primary">
          Confirm Orders
        </Link>
      </div>
    </div>
  );
}
