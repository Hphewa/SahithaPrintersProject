import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { listStockAlerts, snoozeAlert, resolveAlert } from "../services/api";
import { useSocket } from "../context/SocketContext";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
dayjs.extend(relativeTime);

const NAVY = "#0B2A6B";

export default function NotificationBell() {
  const socket = useSocket();
  const nav = useNavigate();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);

  async function load() {
    const res = await listStockAlerts({ status: "open" });
    const arr = res?.data || res?.items || res || [];
    setItems(Array.isArray(arr) ? arr : []);
  }

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!socket) return;
    const onMsg = () => load();
    socket.on("stock-alert", onMsg);
    return () => socket.off("stock-alert", onMsg);
  }, [socket]);

  // suggested qty: at least min, aim for ~2x min
  const suggestQty = (a) => {
    const min = Number(a.minLevel || 0);
    const cur = Number(a.currentQty || 0);
    return Math.max(min * 2 - cur, min);
  };

  const goPlaceOrder = (a) => {
    const qty = Math.max(1, Math.round(suggestQty(a)));
    // Pass alert id so we can snooze/resolve after creation
    const url = `/inventory/supply-orders/new?material=${a.material}&qty=${qty}&alert=${a._id}`;
    setOpen(false);
    nav(url);
  };

  const count = items.length;

  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="relative">
        🔔
        {count > 0 && (
          <span className="absolute -top-1 -right-1 text-xs bg-red-600 text-white rounded-full px-1">
            {count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-96 bg-white border rounded-xl shadow-xl p-3 z-50">
          <div className="font-semibold mb-2">Low Stock Alerts</div>

          <ul className="space-y-2 max-h-96 overflow-auto">
            {items.map((a) => {
              const tone =
                a.severity === "critical"
                  ? "border-red-500 bg-red-50"
                  : a.severity === "low"
                  ? "border-amber-500 bg-amber-50"
                  : "border-sky-500 bg-sky-50";

              return (
                <li key={a._id} className={`p-2 rounded-lg border ${tone}`}>
                  <div className="flex justify-between">
                    <div className="font-medium">{a.materialName}</div>
                    <div className="text-xs text-gray-500">
                      {dayjs(a.updatedAt).fromNow()}
                    </div>
                  </div>

                  <div className="text-sm">
                    Qty <b>{a.currentQty}</b> · Min {a.minLevel} ·{" "}
                    <span className="capitalize">{a.severity}</span>
                  </div>

                  {/* Actions */}
                  <div className="mt-2 flex flex-wrap gap-2">
                    {/* NEW: Place order */}
                    <button
                      className="px-3 py-1.5 rounded-xl text-white"
                      style={{ background: NAVY }}
                      onClick={() => goPlaceOrder(a)}
                      title="Create supply order (prefilled)"
                    >
                      Place order
                    </button>

                    {/* Keep Snooze & Resolve – removed Acknowledge */}
                    <button
                      className="px-3 py-1.5 bg-gray-200 rounded-xl"
                      onClick={() => snoozeAlert(a._id, 120).then(load)}
                      title="Hide for 2 hours"
                    >
                      Snooze 2h
                    </button>
                    <button
                      className="px-3 py-1.5 bg-green-600 text-white rounded-xl"
                      onClick={() => resolveAlert(a._id).then(load)}
                      title="Mark resolved"
                    >
                      Resolve
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
