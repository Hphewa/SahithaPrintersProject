import { useEffect, useState } from "react";
import { listStockAlerts } from "../../../services/api";

export default function LowStockPanel() {
  const [rows, setRows] = useState([]);
  useEffect(() => { listStockAlerts({status:"open"}).then(setRows); }, []);
  return (
    <div className="p-4 bg-white rounded-2xl shadow">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-lg font-semibold">Low Stock</span>
        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100">{rows.length}</span>
      </div>
      <div className="space-y-2">
      {rows.map(a => (
        <div key={a._id} className="p-3 rounded-xl border flex items-center justify-between">
          <div>
            <div className="font-medium">{a.materialName}</div>
            <div className="text-sm text-gray-600">Qty {a.currentQty} / Min {a.minLevel} · <span className="capitalize">{a.severity}</span></div>
          </div>
          <div className="w-40">
            <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
              <div className={`h-full ${a.severity==="critical"?"bg-red-500":a.severity==="low"?"bg-amber-500":"bg-sky-500"}`} style={{ width: `${Math.min(100, (a.currentQty / Math.max(1,a.minLevel))*100)}%` }} />
            </div>
          </div>
        </div>
      ))}
      </div>
    </div>
  );
}
