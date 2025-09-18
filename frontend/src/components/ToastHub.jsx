import { useEffect, useState } from "react";

export default function ToastHub({ bus }) {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    if (!bus) return;
    const onPush = (t) => {
      const id = crypto.randomUUID();
      const item = { id, ...t };
      setToasts((xs) => [item, ...xs]);
      setTimeout(() => setToasts((xs) => xs.filter((x) => x.id !== id)), 5000);
    };
    bus.on("toast:push", onPush);
    return () => bus.off("toast:push", onPush);
  }, [bus]);

  return (
    <div className="fixed right-4 top-4 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="alert shadow-lg bg-base-100 border">
          <div>
            <h4 className="font-semibold">{t.title || "Notification"}</h4>
            <div className="text-sm opacity-80">{t.message}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
