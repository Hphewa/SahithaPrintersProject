import { useCallback, useMemo, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import { listSupplyCalendar } from "../services/api";
import { Link } from "react-router-dom";
import { SL_HOLIDAYS_2025 } from "../data/slHolidays2025";


const LEGEND = [
  { color: "#3b82f6", label: "Order Placed" },
  { color: "#8b5cf6", label: "Expected Delivery" },
  { color: "#10b981", label: "Received" },
  { color: "#f59e0b", label: "Payment Due (Adv/Final)" },
  { color: "#ef4444", label: "Overdue" },
];

export default function SupplyCalendar({ role = "inventory_manager" }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    order_placed: true,
    expected_delivery: true,
    received: true,
    payment_advance_due: true,
    payment_final_due: true,
    overdue: true,
  });

  const fetchEvents = useCallback(async (range) => {
    setLoading(true);
    try {
      const data = await listSupplyCalendar({
        from: range.startStr.slice(0, 10),
        to: range.endStr.slice(0, 10),
        role,
      });
      setEvents(data);
    } finally {
      setLoading(false);
    }
  }, [role]);

  const filtered = useMemo(
    () => events.filter(e => filters[e.extendedProps?.type] !== false),
    [events, filters]
  );

  function onEventClick(info) {
    const p = info.event.extendedProps || {};
    const orderId = p.orderId;
    // Simple inline detail; replace with your modal if you have one.
    alert(
      [
        info.event.title,
        `Type: ${p.type}`,
        `Supplier: ${p.supplierName || "-"}`,
        `Status: ${p.status || "-"}`,
        orderId ? `Order ID: ${orderId}` : "",
      ].filter(Boolean).join("\n")
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <strong>Legend:</strong>
        {LEGEND.map((l) => (
          <span key={l.label} className="inline-flex items-center gap-2">
            <span style={{background:l.color, width:12, height:12, borderRadius:2, display:"inline-block"}} />
            <span className="text-sm">{l.label}</span>
          </span>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {Object.keys(filters).map((k) => (
          <label key={k} className="text-sm inline-flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={filters[k]}
              onChange={(e) => setFilters((f) => ({ ...f, [k]: e.target.checked }))}
            />
            {k.replaceAll("_", " ")}
          </label>
        ))}
      </div>

      <div className="border rounded-lg overflow-hidden">
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "dayGridMonth,timeGridWeek",
          }}
          height="auto"
          timeZone="local"
          events={filtered}
          eventClick={onEventClick}
          datesSet={fetchEvents}
          editable={false}
          selectable={false}
        />
      </div>

      {/* Optional CTA to open the selected order (replace route if needed) */}
      <div className="text-xs text-gray-500">
        Tip: Click an event to see details. Use the filters to focus on delivery or payment dates.
      </div>
    </div>
  );
}
