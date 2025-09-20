// src/pages/support/Chat.jsx
import { useEffect, useState } from "react";

export default function Chat() {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // if already loaded, just maximize
    if (window.Tawk_API) {
      window.Tawk_API.maximize?.();
      setLoaded(true);
      return;
    }

    const s1 = document.createElement("script");
    s1.async = true;
    s1.src = "https://embed.tawk.to/REPLACE_WITH_YOUR_PROPERTY/REPLACE_WITH_WIDGET_ID";
    s1.charset = "UTF-8";
    s1.setAttribute("crossorigin", "*");
    s1.onload = () => {
      setLoaded(true);
      window.Tawk_API?.maximize?.();
    };

    const s0 = document.getElementsByTagName("script")[0];
    s0.parentNode.insertBefore(s1, s0);

    return () => {
      // optional: don’t remove the script; Tawk keeps a singleton widget
    };
  }, []);

  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="text-sm opacity-70">
        {loaded ? "Chat widget opened." : "Loading chat…"}
      </div>
    </div>
  );
}
