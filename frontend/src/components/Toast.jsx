import { useEffect, useState } from "react";

export default function ToastHost() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    function onToast(e) {
      const item = e.detail;
      setItems((prev) => [...prev, item]);
      setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== item.id));
      }, item.ms || 4000);
    }
    window.addEventListener("app:toast", onToast);
    return () => window.removeEventListener("app:toast", onToast);
  }, []);

  return (
    <div className="fixed bottom-4 right-4 space-y-2 z-50">
      {items.map((t) => (
        <div
          key={t.id}
          className="bg-white border shadow-lg rounded-xl px-4 py-3 max-w-sm"
          style={{ borderColor: "#0B2A6B" }}
        >
          <div className="font-semibold" style={{ color: "#0B2A6B" }}>
            {t.title || "Notification"}
          </div>
          {t.body && <div className="text-sm text-gray-700">{t.body}</div>}
          {t.actionLabel && t.onAction && (
            <button
              className="mt-2 text-sm underline"
              onClick={t.onAction}
            >
              {t.actionLabel}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

// helper to fire a toast from anywhere
export function toast({ title, body, actionLabel, onAction, ms = 4000 }) {
  const id = Math.random().toString(36).slice(2);
  window.dispatchEvent(
    new CustomEvent("app:toast", { detail: { id, title, body, actionLabel, onAction, ms } })
  );
}
