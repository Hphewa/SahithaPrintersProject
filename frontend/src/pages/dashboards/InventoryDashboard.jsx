// frontend/src/pages/inventory/InventoryDashboard.jsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listStockAlerts, fetchInventoryMonthly } from "../../services/api";
import { exportInventoryMonthlyPDF } from "../../reports/inventoryMonthlyPdf";
import NotificationBell from "../../components/NotificationBell";
import dayjs from "dayjs";
import SupplyCalendarMini from "../../components/SupplyCalendarMini";

// ⬇️ ADD
import StockCategoryCharts from "../inventory/widgets/StockCategoryCharts";

export default function InventoryDashboard() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const [monthLoading, setMonthLoading] = useState(false);

  async function loadAlerts() {
    setLoading(true);
    setErr("");
    try {
      const res = await listStockAlerts({ status: "open" });
      const arr = res?.data || res?.items || res || [];
      setAlerts(Array.isArray(arr) ? arr : []);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message || "Failed to load alerts");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAlerts();
  }, []);

  async function onExportMonthlyPdf() {
    try {
      setMonthLoading(true);
      const { data: report } = await fetchInventoryMonthly(month); // expect { ok, data }
      await exportInventoryMonthlyPDF(report, {
        companyName: "Sahitha Printers",
        companyLine2:
          "No. 123, Main Street, Maharagama, Sri Lanka • +94 77 000 0000",
      });
    } catch (e) {
      alert(e?.message || "Failed to generate monthly PDF");
    } finally {
      setMonthLoading(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold mb-2">Inventory Manager</h1>
          <p className="text-sm opacity-70">
            Quick actions for suppliers, products, and raw materials
          </p>
        </div>

        {/* Actions: month export + bell */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <input
              type="month"
              className="input input-sm input-bordered"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              title="Report month"
            />
            <button
              className="btn btn-sm btn-outline"
              onClick={onExportMonthlyPdf}
              disabled={monthLoading}
              title="Export Monthly Inventory Summary"
            >
              {monthLoading ? "Generating…" : "Export month"}
            </button>
          </div>

          <NotificationBell />
          <Link className="btn" to="/inventory/reports/supply-monthly">
            Monthly Supply Orders Report
          </Link>
        </div>
      </div>

      <div className="h-4" />

      {/* Low-stock summary panel */}
      {!loading && !!alerts.length && (
        <div className="mb-6 rounded bg-red-600 text-white p-3">
          <div className="flex items-center gap-3">
            <strong>{alerts.length}</strong>
            <span>
              {alerts.length === 1 ? "item is" : "items are"} below the reorder
              level.
            </span>
            <button className="btn btn-xs ml-auto" onClick={loadAlerts}>
              Refresh
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2 text-sm">
            {alerts.slice(0, 5).map((a) => {
              const name = a.materialName || a.material?.name || "material";
              const qty = a.currentQty ?? a.material?.quantity ?? "-";
              const rl = a.minLevel ?? a.material?.reorderLevel ?? "-";
              return (
                <span key={a._id || name} className="bg-white/20 rounded px-2 py-1">
                  {name} — {qty} / {rl}
                </span>
              );
            })}
            {alerts.length > 5 && (
              <span className="opacity-90">+{alerts.length - 5} more</span>
            )}
            <Link className="underline ml-auto" to="/inventory/raw-materials">
              Review materials
            </Link>
          </div>
        </div>
      )}
      {err && <div className="alert alert-error mb-4">{err}</div>}

      {/* Quick links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        <Link className="btn btn-primary" to="/inventory/raw-materials/new">
          + Add Raw Material
        </Link>
        <Link className="btn" to="/inventory/raw-materials">
          View Raw Materials
        </Link>
        <Link className="btn" to="/inventory/suppliers">
          Manage Suppliers
        </Link>
        <Link className="btn btn-primary" to="/inventory/products/new">
          + Add Product
        </Link>
        <Link className="btn" to="/inventory/products">
          Manage Products
        </Link>
        <Link className="btn" to="/inventory/supply-orders">
          Raw material orders
        </Link>
      </div>

      <div className="mt-3">
        <Link className="btn" to="/inventory/usages">
          Verify material usage
        </Link>
      </div>

      {/* Charts */}
      <div className="mt-6">
        <StockCategoryCharts />
      </div>

      {/* Calendar */}
      <div className="mt-6">
        <h3 className="text-lg font-medium mb-2">Raw Material Calendar</h3>
  <SupplyCalendarMini role="inventory_manager" />
      </div>
    </div>
  );
}