// frontend/src/components/DeliveryCalendar.jsx
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import api from "../services/api";

const NAVY = "#0B2A6B";

// Legend colors
const COLORS = {
  placed: "#4F8EF7",
  expected: "#9B6BFA",
  received: "#1DBE7B",
  cancelled: "#F25C54",
  holiday: "#F4A62A",
};

/* ---------------- date helpers (LOCAL, not UTC) ---------------- */
function startOfMonth(d) {
  const x = new Date(d);
  x.setDate(1);
  x.setHours(0, 0, 0, 0);
  return x;
}
function endOfMonth(d) {
  const x = new Date(d);
  x.setMonth(x.getMonth() + 1, 0);
  x.setHours(23, 59, 59, 999);
  return x;
}
function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function sameDate(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
function localYMD(dt) {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function weekdayNames() {
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
}

/* Example holidays */
const HOLIDAYS = new Set([
  "2025-01-13",
  "2025-01-14",
  "2025-02-11",
  "2025-03-14",
  "2025-04-10",
  "2025-05-08",
  "2025-06-06",
  "2025-07-05",
  "2025-08-03",
  "2025-09-01",
  "2025-10-01",
  "2025-11-30",
  "2025-12-29",
]);

/* bucket color by delivery status/date */
function colorBucket(delivery) {
  const status = String(delivery.status || "").toLowerCase();
  const date = delivery.deliveryDate ? new Date(delivery.deliveryDate) : null;
  const now = new Date();
  if (status === "cancelled") return "cancelled";
  if (status === "delivered") return "received";
  if (date && date > now) return "expected";
  return "placed"; // assigned / pending
}

/* Bigger status dots on dates (visible) */
function DayDot({ count, colors }) {
  if (!count) return null;
  const unique = colors.slice(0, 3);
  if (count <= 3) {
    return (
      <div className="flex gap-1.5 mt-1.5">
        {unique.map((c, i) => (
          <span
            key={i}
            className="inline-block rounded-full"
            style={{ width: 10, height: 10, background: COLORS[c] }}
          />
        ))}
      </div>
    );
  }
  return (
    <div
      className="inline-flex items-center justify-center rounded-full text-[11px] mt-1.5"
      style={{ width: 22, height: 22, background: `${NAVY}10`, color: NAVY }}
      title={`${count} deliveries`}
    >
      {count}
    </div>
  );
}

/* In-cell details panel (opens on click) */
function InlineDayPanel({ items, day, ownerView, onClose }) {
  return (
    <div
      className="absolute left-1 right-1 top-6 bottom-1 z-20 bg-white border rounded-lg shadow-md p-2 overflow-auto"
      role="dialog"
      aria-label="Delivery details"
    >
      <div className="flex items-center justify-between mb-1">
        <div className="text-xs font-semibold" style={{ color: NAVY }}>
          {day.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
        </div>
        <button
          onClick={onClose}
          className="text-xs px-2 py-0.5 rounded"
          style={{ background: `${NAVY}10`, color: NAVY }}
          title="Close"
        >
          ✕
        </button>
      </div>

      <div className="space-y-1.5">
        {items.map((d) => {
          const bucket = colorBucket(d);
          const title =
            d.title || (d.orderId?.orderNo ? `Order ${d.orderId.orderNo}` : "Delivery");
          const rider = ownerView
            ? d.assignedTo?.name ||
              [d.assignedTo?.first_name, d.assignedTo?.last_name]
                .filter(Boolean)
                .join(" ") ||
              d.assignedToName ||
              ""
            : "";
          const timeStr =
            d.timeStart && d.timeEnd
              ? `${d.timeStart}–${d.timeEnd}`
              : d.timeStart || d.timeEnd || "All day";

          return (
            <div key={d._id} className="border rounded p-1.5">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block rounded"
                  style={{ width: 8, height: 8, background: COLORS[bucket] }}
                />
                <div className="text-[13px] font-medium truncate">{title}</div>
              </div>
              <div className="text-[11px] text-slate-600">
                {timeStr}
                {rider ? ` • Rider: ${rider}` : ""}
              </div>
              <div className="text-[11px] opacity-70">
                Status: {String(d.status || "").replaceAll("_", " ")}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** DeliveryCalendar
 *  scope: "owner" | "me"
 */
export default function DeliveryCalendar({ scope = "owner" }) {
  const wrapperRef = useRef(null);
  const [cursor, setCursor] = useState(new Date());
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  /* Selected day key for click panel */
  const [selectedKey, setSelectedKey] = useState(null);

  /* Close inline panel on outside click or Escape */
  useEffect(() => {
    function onDocDown(e) {
      if (!wrapperRef.current) return;
      const within = wrapperRef.current.contains(e.target);
      if (!within) setSelectedKey(null);
    }
    function onEsc(e) {
      if (e.key === "Escape") setSelectedKey(null);
    }
    document.addEventListener("mousedown", onDocDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  /* load range (memoized) – uses LOCAL date strings to avoid UTC drift */
  const loadRange = useCallback(
    async (d) => {
      setBusy(true);
      setErr("");
      try {
        const start = startOfMonth(d);
        const end = endOfMonth(d);
        const from = localYMD(addDays(start, -7));
        const to = localYMD(addDays(end, +7));
        const url = scope === "owner" ? "/api/deliveries" : "/api/deliveries/for-me";
        const { data } = await api.get(`${url}?from=${from}&to=${to}`);
        const list = data?.data ?? data ?? [];
        setRows(Array.isArray(list) ? list : []);
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        setBusy(false);
      }
    },
    [scope]
  );

  useEffect(() => {
    loadRange(cursor);
  }, [cursor, loadRange]);

  /* group by local yyyy-mm-dd */
  const byDate = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => {
      const d = r.deliveryDate ? new Date(r.deliveryDate) : null;
      if (!d) return;
      const key = localYMD(d);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(r);
    });
    return map;
  }, [rows]);

  /* build 6-week grid */
  const weeks = useMemo(() => {
    const first = startOfMonth(cursor);
    const start = addDays(first, -first.getDay()); // back to Sunday
    const grid = [];
    let cur = start;
    for (let w = 0; w < 6; w++) {
      const days = [];
      for (let i = 0; i < 7; i++) {
        days.push(new Date(cur));
        cur = addDays(cur, 1);
      }
      grid.push(days);
    }
    return grid;
  }, [cursor]);

  return (
    <div
      ref={wrapperRef}
      className="relative bg-white rounded-2xl shadow-sm border border-slate-200 overflow-visible"
    >
      {/* header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div>
          <div className="text-xl font-semibold" style={{ color: NAVY }}>
            {cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          </div>
          {/* UPDATED: instruction now “Click …” */}
          <div className="text-xs text-slate-500">Click a date to see deliveries</div>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="btn btn-sm"
            style={{ backgroundColor: NAVY, color: "#fff", borderColor: NAVY }}
            onClick={() => setCursor(addDays(startOfMonth(cursor), -1))}
            title="Previous month"
          >
            ‹
          </button>
          <button
            className="btn btn-sm"
            style={{ backgroundColor: NAVY, color: "#fff", borderColor: NAVY }}
            onClick={() => setCursor(new Date())}
            title="Today"
          >
            Today
          </button>
          <button
            className="btn btn-sm"
            style={{ backgroundColor: NAVY, color: "#fff", borderColor: NAVY }}
            onClick={() => setCursor(addDays(endOfMonth(cursor), +1))}
            title="Next month"
          >
            ›
          </button>
        </div>
      </div>

      {/* body */}
      <div className="p-4">
        {/* weekday header */}
        <div className="grid grid-cols-7 text-xs font-medium text-slate-500 mb-2">
          {weekdayNames().map((d) => (
            <div key={d} className="px-2 py-1">
              {d}
            </div>
          ))}
        </div>

        {/* grid */}
        <div className="grid grid-cols-7 gap-y-1">
          {weeks.map((row, ri) => (
            <div key={ri} className="contents">
              {row.map((day, di) => {
                const key = localYMD(day);
                const list = byDate.get(key) || [];
                const buckets = [...new Set(list.map(colorBucket))];
                const isToday = sameDate(day, new Date());
                const inMonth = day.getMonth() === cursor.getMonth();
                const isHoliday = HOLIDAYS.has(key);

                return (
                  <div
                    key={di}
                    data-day-key={key}
                    className={`relative h-24 border rounded-xl p-2 cursor-pointer
                                ${inMonth ? "bg-white" : "bg-slate-50"}
                                ${isHoliday ? "ring-1 ring-yellow-400/50" : ""}
                               `}
                    /* HOVER BEHAVIOR REMOVED */
                    onClick={() => {
                      if (!list.length) return;
                      setSelectedKey((prev) => (prev === key ? null : key));
                    }}
                    title={list.length ? "Click to view details" : undefined}
                  >
                    {/* date number */}
                    <div className="flex items-center justify-between">
                      <div className="text-xs opacity-70">{day.getDate()}</div>
                      {isToday && (
                        <span
                          className="inline-block rounded-full"
                          title="Today"
                          style={{ width: 8, height: 8, background: NAVY }}
                        />
                      )}
                    </div>

                    {/* holiday tag */}
                    {isHoliday && (
                      <div className="mt-1 text-[10px] inline-flex items-center gap-1">
                        <span
                          className="inline-block rounded"
                          style={{ width: 8, height: 8, background: COLORS.holiday }}
                        />
                        Holiday
                      </div>
                    )}

                    {/* dots / count */}
                    <DayDot count={list.length} colors={buckets} />

                    {/* IN-CELL details (click) */}
                    {selectedKey === key && list.length > 0 && (
                      <InlineDayPanel
                        items={list}
                        day={day}
                        ownerView={scope === "owner"}
                        onClose={() => setSelectedKey(null)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {err && <div className="mt-3 text-sm text-red-600">{err}</div>}
        {busy && <div className="mt-3 text-sm text-slate-600">Loading…</div>}
      </div>
    </div>
  );
}
