// src/pages/inventory/StockCharts.jsx
import { useState } from "react";
import {useNavigate } from "react-router-dom";
import StockCategoryCharts from "./widgets/StockCategoryCharts";

const NAVY = "#0B2A6B";

export default function StockCharts() {
  const navigate = useNavigate();
  const [month, setMonth] = useState(() => {
    const d = new Date(); const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${d.getFullYear()}-${m}`;
  });

  function openMonthlyView() {
    navigate(`/inventory/reports/monthly?month=${month}`);
  }

  return (
    <div className="mx-auto max-w-7xl w-full px-3 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3">
        <div>
          <h1 className="font-bold text-[clamp(20px,2.6vw,32px)]" style={{ color: NAVY }}>
            Current Stock Charts
          </h1>
          <p className="opacity-70 text-sm">
            Visual breakdowns for raw materials and categories (paper, ink, board, finishing).
          </p>
        </div>

        {/* Moved controls: open dedicated view */}
        <div className="flex items-center gap-2">
          <input
            type="month"
            className="input input-sm input-bordered"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            title="Choose report month"
          />
          <button className="btn btn-sm btn-outline" onClick={openMonthlyView}>
            Open Monthly Report View
          </button>
        
        </div>
      </div>

      <div className="rounded-2xl bg-white shadow p-4 border mt-4" style={{ borderColor: "#eef1f5" }}>
        <StockCategoryCharts />
      </div>
    </div>
  );
}
