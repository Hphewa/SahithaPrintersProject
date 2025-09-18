// frontend/src/components/notifications/NotificationBell.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { bus } from "../../utils/bus";
import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "../../services/api";

/**
 * Props:
 *  - filter?: (n) => boolean     // optional filter for which items to show
 *  - pageSize?: number           // default 20
 */
export default function NotificationBell({ filter, pageSize = 20 }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);     // newest first
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);

  const visible = useMemo(
    () => (filter ? items.filter(filter) : items),
    [items, filter]
  );

  const unreadCount = useMemo(
    () => visible.filter((n) => !n.readAt && !n.read).length,
    [visible]
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listNotifications({ page: 1, limit: pageSize });
      setItems(rows || []);
    } catch {
      // swallow
    } finally {
      setLoading(false);
    }
  }, [pageSize]);

  // initial load
  useEffect(() => { refresh(); }, [refresh]);

  // Live push from socket (via bus)
  useEffect(() => {
    const off = bus.on("notify", (arr) => {
      const list = Array.isArray(arr) ? arr : [arr];
      const toAdd = filter ? list.filter(filter) : list;
      if (!toAdd.length) return;
      setItems((prev) => [...toAdd, ...prev].slice(0, pageSize));
    });
    return off;
  }, [filter, pageSize]);

  useEffect(() => { setUnread(unreadCount); }, [unreadCount]);

  async function onOpenToggle() {
    const next = !open;
    setOpen(next);
    if (next) await refresh();
  }

  async function onMarkOne(n) {
    try {
      await markNotificationRead(n._id || n.id);
      setItems((prev) =>
        prev.map((x) =>
          (x._id || x.id) === (n._id || n.id) ? { ...x, read: true, readAt: new Date().toISOString() } : x
        )
      );
    } catch {}
  }

  async function onMarkAll() {
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((x) => ({ ...x, read: true, readAt: new Date().toISOString() })));
    } catch {}
  }

  function openAction(n) {
    const url = n.actionUrl || n.action || n.url || "";
    if (!url) return;
    if (url.startsWith("/")) {
      navigate(url);
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div className="relative">
      <button
        className="btn btn-ghost btn-circle"
        aria-label="Notifications"
        onClick={onOpenToggle}
        title="Notifications"
      >
        <div className="indicator">
          <span className="text-xl">🔔</span>
          {unread > 0 && (
            <span className="badge badge-error badge-sm indicator-item">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </div>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-96 max-w-[90vw] rounded-xl shadow-xl bg-base-100 z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <div className="font-semibold">Notifications</div>
            <button
              className="btn btn-ghost btn-xs"
              onClick={onMarkAll}
              disabled={!unread}
              title="Mark all as read"
            >
              Mark all read
            </button>
          </div>

          <div className="max-h-96 overflow-auto">
            {loading && <div className="p-4 opacity-70">Loading…</div>}

            {!loading && visible.length === 0 && (
              <div className="p-4 opacity-70">No notifications</div>
            )}

            {!loading &&
              visible.map((n) => {
                const key = n._id || n.id;
                return (
                  <div
                    key={key}
                    className={`px-4 py-3 border-b last:border-0 ${
                      n.read || n.readAt ? "opacity-70" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {n.title || "Notification"}
                        </div>
                        {n.message && (
                          <div className="text-sm opacity-80 whitespace-pre-wrap">
                            {n.message}
                          </div>
                        )}
                        {n.createdAt && (
                          <div className="text-xs opacity-60 mt-1">
                            {new Date(n.createdAt).toLocaleString()}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        {n.actionUrl && (
                          <button
                            className="link link-primary text-sm"
                            onClick={() => openAction(n)}
                          >
                            Open
                          </button>
                        )}
                        {!n.read && (
                          <button
                            className="btn btn-ghost btn-xs"
                            onClick={() => onMarkOne(n)}
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
