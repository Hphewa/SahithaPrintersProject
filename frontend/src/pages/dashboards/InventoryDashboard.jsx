import { Link } from "react-router-dom";

export default function InventoryDashboard() {
return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-4">Inventory Manager</h1>
      <div className="grid gap-3">
        <Link className="btn" to="/inventory/suppliers">Manage Suppliers</Link>
      </div>
    </div>
  );
}
