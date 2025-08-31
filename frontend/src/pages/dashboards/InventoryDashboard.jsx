// src/pages/dashboards/InventoryDashboard.jsx
import { Link } from "react-router-dom";

export default function InventoryDashboard() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-2">Inventory Manager</h1>
      <p className="text-sm opacity-70 mb-6">
        Quick actions for suppliers, products, and raw materials
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {/* ─── Raw materials ─────────────────────────────────────────── */}
        <Link className="btn btn-primary" to="/inventory/raw-materials/new">
          + Add Raw Material
        </Link>
        <Link className="btn" to="/inventory/raw-materials">
          View Raw Materials
        </Link>

        {/* ─── Suppliers ─────────────────────────────────────────────── */}
        <Link className="btn" to="/inventory/suppliers">
          Manage Suppliers
        </Link>

        {/* ─── Products ──────────────────────────────────────────────── */}
        <Link className="btn btn-primary" to="/inventory/products/new">
          + Add Product
        </Link>
        <Link className="btn" to="/inventory/products">
          View Products
        </Link>

          <Link className="btn" to="/inventory/supply-orders">
          Raw material orders
        </Link>
      </div>
    </div>
  );
}
