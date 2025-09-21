// frontend/src/components/notifications/NotificationBell.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { bus } from "../../utils/bus";
import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification, // make sure this exists in services/api
} from "../../services/api";

/* ---------- helpers to persist client-side hides ---------- */
const HIDDEN_KEY = "notif:hidden:v1";
function loadHiddenIds() {
  try {
    const raw = localStorage.getItem(HIDDEN_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}
function saveHiddenIds(set) {
  try {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(Array.from(set)));
  } catch {}
}

/**
 * Props:
 *  - filter?: (n) => boolean     // optional filter for which items to show
 *  - pageSize?: number           // default 20
 */
export default function NotificationBell({ filter, pageSize = 20 }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]); // newest first
  const [hiddenIds, setHiddenIds] = useState(() => loadHiddenIds());
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);

  // only show items that aren't in the hidden set, then apply external filter
  const baseVisible = useMemo(
    () => items.filter((n) => !hiddenIds.has(n._id || n.id)),
    [items, hiddenIds]
  );
  const visible = useMemo(
    () => (filter ? baseVisible.filter(filter) : baseVisible),
    [baseVisible, filter]
  );

  const unreadCount = useMemo(
    () => visible.filter((n) => !n.readAt && !n.read).length,
    [visible]
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const rows = (await listNotifications({ page: 1, limit: pageSize })) || [];
      // keep items but drop anything the user cleared (hiddenIds)
      const cleaned = rows.filter((n) => !hiddenIds.has(n._id || n.id));
      setItems(cleaned);
    } catch {
      // swallow
    } finally {
      setLoading(false);
    }
  }, [pageSize, hiddenIds]);

  // initial load
  useEffect(() => {
    refresh();
  }, [refresh]);

  // Live push from socket (via bus)
  useEffect(() => {
    const off = bus.on("notify", (arr) => {
      const list = Array.isArray(arr) ? arr : [arr];
      // drop hidden items, then optional external filter
      const cleaned = list.filter((n) => !hiddenIds.has(n._id || n.id));
      const toAdd = filter ? cleaned.filter(filter) : cleaned;
      if (!toAdd.length) return;
      setItems((prev) => [...toAdd, ...prev].slice(0, pageSize));
    });
    return off;
  }, [filter, pageSize, hiddenIds]);

  useEffect(() => {
    setUnread(unreadCount);
  }, [unreadCount]);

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
          (x._id || x.id) === (n._id || n.id)
            ? { ...x, read: true, readAt: new Date().toISOString() }
            : x
        )
      );
    } catch {}
  }

  async function onMarkAll() {
    try {
      await markAllNotificationsRead();
      setItems((prev) =>
        prev.map((x) => ({ ...x, read: true, readAt: new Date().toISOString() }))
      );
    } catch {}
  }

  // Clear = delete on server (if available) + remember hidden locally
  async function onClearOne(n) {
    const id = n._id || n.id;
    try {
      if (typeof deleteNotification === "function") {
        await deleteNotification(id);
      } else {
        // fallback: at least mark read
        await markNotificationRead(id);
      }
    } catch {
      // ignore network/API errors; proceed to hide locally
    } finally {
      setItems((prev) => prev.filter((x) => (x._id || x.id) !== id));
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        saveHiddenIds(next);
        return next;
      });
    }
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
                const isRead = n.read || n.readAt;
                return (
                  <div
                    key={key}
                    className={`px-4 py-3 border-b last:border-0 ${
                      isRead ? "opacity-70" : ""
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

                        {!isRead && (
                          <button
                            className="btn btn-ghost btn-xs"
                            onClick={() => onMarkOne(n)}
                          >
                            Mark read
                          </button>
                        )}

                        {/* Clear = delete + hide forever */}
                        <button
                          className="link text-error text-sm"
                          onClick={() => onClearOne(n)}
                          title="Delete this notification"
                        >
                          Clear
                        </button>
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
