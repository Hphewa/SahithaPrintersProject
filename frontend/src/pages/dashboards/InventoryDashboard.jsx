// src/pages/inventory/InventoryDashboard.jsx
import { Link } from "react-router-dom";

export default function InventoryDashboard() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-2">Inventory Manager</h1>
      <p className="text-sm opacity-70 mb-6">
        Quick actions for suppliers and products
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* suppliers */}
        <Link className="btn" to="/inventory/suppliers">
          Manage Suppliers
        </Link>

        {/* ✅ add product */}
        <Link className="btn btn-primary" to="/inventory/products/new">
          + Add Product
        </Link>

        {/* (optional) view products list, if/when you build it */}
        <Link className="btn" to="/inventory/products">
          View Products
        </Link>
      </div>
    </div>
  );
}
