import { Link } from "react-router-dom";

export default function OwnerDashboard() {
 return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-4">Owner Dashboard</h1>
      <div className="grid gap-3">
        <Link className="btn" to="/owner/workers">Manage Workers</Link>
        {/* add other owner links later */}
      </div>
    </div>
  );
}
