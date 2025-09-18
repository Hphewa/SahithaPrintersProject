import { useEffect, useState } from "react";
import { listStockAlerts, ackAlert, snoozeAlert, resolveAlert } from "../services/api";
import { useSocket } from "../context/SocketContext";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
dayjs.extend(relativeTime);

export default function NotificationBell() {
  const socket = useSocket();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);

  async function load() { setItems(await listStockAlerts({ status: "open" })); }
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!socket) return;
    const onMsg = (payload) => {
      // toast
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(`Stock ${payload.alert.severity}: ${payload.alert.materialName}`, { body: `Qty ${payload.alert.currentQty}` });
      }
      load();
    };
    socket.on("stock-alert", onMsg);
    return () => socket.off("stock-alert", onMsg);
  }, [socket]);

  // ask once for browser permission (optional, no email)
  useEffect(() => { if ("Notification" in window && Notification.permission === "default") Notification.requestPermission(); }, []);

  const count = items.length;

  return (
    <div className="relative">
      <button onClick={() => setOpen(v=>!v)} className="relative">
        🔔
        {count > 0 && <span className="absolute -top-1 -right-1 text-xs bg-red-600 text-white rounded-full px-1">{count}</span>}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-96 bg-white border rounded-xl shadow-xl p-3 z-50">
          <div className="font-semibold mb-2">Low Stock Alerts</div>
          <ul className="space-y-2 max-h-96 overflow-auto">
            {items.map(a => (
              <li key={a._id} className={`p-2 rounded-lg border ${a.severity==="critical"?"border-red-500 bg-red-50":a.severity==="low"?"border-amber-500 bg-amber-50":"border-sky-500 bg-sky-50"}`}>
                <div className="flex justify-between">
                  <div className="font-medium">{a.materialName}</div>
                  <div className="text-xs text-gray-500">{dayjs(a.updatedAt).fromNow()}</div>
                </div>
                <div className="text-sm">Qty <b>{a.currentQty}</b> · Min {a.minLevel} · <span className="capitalize">{a.severity}</span></div>
                <div className="mt-2 flex gap-2">
                  <button className="px-2 py-1 bg-gray-200 rounded" onClick={()=>ackAlert(a._id).then(load)}>Acknowledge</button>
                  <button className="px-2 py-1 bg-gray-200 rounded" onClick={()=>snoozeAlert(a._id, 120).then(load)}>Snooze 2h</button>
                  <button className="px-2 py-1 bg-green-600 text-white rounded" onClick={()=>resolveAlert(a._id).then(load)}>Resolve</button>
                  {/* Optional: open prefilled supply order by linking to your page with query ?material=...&qty=... */}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
