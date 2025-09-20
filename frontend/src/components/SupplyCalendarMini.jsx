import { useCallback, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import { listSupplyCalendar } from "../services/api";
import { SL_HOLIDAYS_2025 } from "../data/slHolidays2025";
import { Link } from "react-router-dom";

/** colors (sync with backend) */
const COLORS = {
  order_placed: "#3b82f6",
  expected_delivery: "#8b5cf6",
  received: "#10b981",
  cancelled: "#ef4444",
  holiday: "#f59e0b", // amber for holidays
};

function sameYMD(a, b) {
  const x = new Date(a);
  const y = new Date(b);
  return (
    x.getFullYear() === y.getFullYear() &&
    x.getMonth() === y.getMonth() &&
    x.getDate() === y.getDate()
  );
}

export default function SupplyCalendarMini({ role = "inventory_manager" }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [popup, setPopup] = useState({ open: false, date: null, items: [] });

  const fetchEvents = useCallback(
    async (range) => {
      setErr("");
      setLoading(true);
      try {
        // 1) supply-related events
        const data = await listSupplyCalendar({
          from: range.startStr.slice(0, 10),
          to: range.endStr.slice(0, 10),
          role,
        });

        // 2) holiday events (client-side merged; move to backend later if you like)
        const startYear = new Date(range.startStr).getFullYear();
        const holidayEvents =
          startYear === 2025
            ? SL_HOLIDAYS_2025.map((h) => ({
                id: `holiday_${h.date}`,
                title: h.name,
                start: h.date,
                allDay: true,
                color: COLORS.holiday,
                extendedProps: { type: "holiday", name: h.name },
              }))
            : [];

        // keep only 4 types + holiday
        const keep = new Set([
          "order_placed",
          "expected_delivery",
          "received",
          "cancelled",
          "holiday",
        ]);
        const filtered = (data || []).filter((e) =>
          keep.has(e.extendedProps?.type)
        );

        setEvents([...filtered, ...holidayEvents]);
      } catch (e) {
        setErr(e?.response?.data?.error || e.message || "Failed to load calendar");
        setEvents([]);
      } finally {
        setLoading(false);
      }
    },
    [role]
  );

  // hide text inside events; we only want colored bars
  function renderEventContent() {
    return { domNodes: [] }; // render nothing
  }

  // collect items for clicked date
  function onDateClick(arg) {
    const date = arg.date;
    const items = events.filter((ev) => sameYMD(ev.start, date));
    setPopup({ open: true, date, items });
  }

  return (
    <div className="mini-cal">
      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <strong>Legend:</strong>
        {[
          { color: COLORS.order_placed, label: "Order Placed" },
          { color: COLORS.expected_delivery, label: "Expected Delivery" },
          { color: COLORS.received, label: "Received" },
          { color: COLORS.cancelled, label: "Cancelled" },
          { color: COLORS.holiday, label: "Poya/Public Holiday" },
        ].map((l) => (
          <span key={l.label} className="inline-flex items-center gap-2">
            <span
              style={{
                background: l.color,
                width: 12,
                height: 12,
                borderRadius: 2,
                display: "inline-block",
              }}
            />
            <span className="text-xs">{l.label}</span>
          </span>
        ))}
      </div>

      {err && <div className="text-xs text-red-600 mb-2">{err}</div>}

      <div className="border rounded-lg overflow-hidden">
        <FullCalendar
          plugins={[dayGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "", // compact
          }}
          height={360} // SMALL height
          contentHeight={320}
          aspectRatio={1.35}
          events={events}
          eventContent={renderEventContent}
          datesSet={fetchEvents}
          dateClick={onDateClick}
          dayMaxEventRows={4}
          dayMaxEvents={true}
        />
      </div>

      {/* Popup */}
      {popup.open && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50"
          onClick={() => setPopup({ open: false, date: null, items: [] })}
        >
          <div
            className="bg-white rounded-lg shadow-lg p-4 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold">
                {popup.date && popup.date.toLocaleDateString()}
              </h3>
              <button
                className="btn btn-xs"
                onClick={() => setPopup({ open: false, date: null, items: [] })}
              >
                Close
              </button>
            </div>

            {!popup.items.length && (
              <div className="text-sm opacity-70">No events.</div>
            )}

            <ul className="space-y-2 max-h-80 overflow-y-auto">
              {popup.items.map((ev) => {
                const type = ev.extendedProps?.type;
                const label =
                  type === "order_placed"
                    ? "Order placed"
                    : type === "expected_delivery"
                    ? "Expected delivery"
                    : type === "received"
                    ? "Received"
                    : type === "cancelled"
                    ? "Cancelled"
                    : "Holiday";
                const supplier = ev.extendedProps?.supplierName;
                const orderId = ev.extendedProps?.orderId;
                const name = ev.extendedProps?.name; // holiday name

                // Build correct detail URL based on role
                const orderUrl =
                  role === "supplier"
                    ? `/supplier/supply-orders/${orderId}`
                    : `/inventory/supply-orders/${orderId}`;

                return (
                  <li key={ev.id} className="flex items-start gap-2">
                    <span
                      className="mt-1"
                      style={{
                        background: ev.color,
                        width: 10,
                        height: 10,
                        borderRadius: 2,
                        display: "inline-block",
                      }}
                    />
                    <div className="text-sm">
                      <div className="font-medium">
                        {label}
                        {name ? ` • ${name}` : ""}
                      </div>
                      {supplier && (
                        <div className="opacity-70">Supplier: {supplier}</div>
                      )}

                      {orderId && (
                        <div className="mt-1">
                          <Link className="link link-primary" to={orderUrl}>
                            View order
                          </Link>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* component-scoped CSS to make events as tiny colored bars */}
      <style>{`
        .mini-cal .fc { font-size: 12px; }
        .mini-cal .fc-toolbar { padding: 6px 8px; }
        .mini-cal .fc-toolbar-title { font-size: 14px; }
        .mini-cal .fc-daygrid-day-number { font-size: 11px; padding: 2px 4px; }
        .mini-cal .fc-event-title, .mini-cal .fc-event-time { display: none; }
        .mini-cal .fc-daygrid-event { height: 6px; margin: 2px 2px; border-radius: 4px; }
      `}</style>
    </div>
  );
}
