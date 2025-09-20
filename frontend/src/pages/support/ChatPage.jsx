import { useEffect, useRef, useState } from "react";

const NAVY = "#0B2A6B";
const GREY = "#E7ECF4";

function Bubble({ from, text }) {
  const isUser = from === "user";
  return (
    <div className={`w-full flex ${isUser ? "justify-end" : "justify-start"} mb-2`}>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm leading-6`}
        style={{
          background: isUser ? NAVY : GREY,
          color: isUser ? "white" : "#1F2A44",
          border: isUser ? "none" : "1px solid #D7DFEB",
        }}
      >
        {text}
      </div>
    </div>
  );
}

export default function ChatPage() {
  const [messages, setMessages] = useState([
    { from: "bot", text: "👋 Hi! I’m your virtual assistant. Ask me about products, quotes, orders, or delivery." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollerRef = useRef(null);

  // always scroll to latest
  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    setMessages((m) => [...m, { from: "user", text }]);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            // turn our UI history into a minimal chat history for the API
            ...messages.map((m) => ({
              role: m.from === "user" ? "user" : "assistant",
              content: m.text,
            })),
            { role: "user", content: text },
          ],
        }),
      });

      if (!res.ok) {
        const t = await res.text();
        throw new Error(t || "Chat error");
      }
      const data = await res.json();
      setMessages((m) => [...m, { from: "bot", text: data.reply }]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        {
          from: "bot",
          text:
            "⚠️ Sorry—I'm having trouble replying right now. Please try again in a moment or call 011 284 1251.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const quickAsk = (q) => {
    setInput(q);
    setTimeout(send, 0);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <div className="mb-4">
        <h1 className="text-xl md:text-2xl font-semibold" style={{ color: NAVY }}>
          Live Chat
        </h1>
        <p className="text-sm opacity-80" style={{ color: NAVY }}>
          Ask anything about quotations, orders, delivery, invoices, or our products.
        </p>
      </div>

      {/* suggestions */}
      <div className="flex flex-wrap gap-2 mb-4">
        {[
          "How do I place an order?",
          "What’s the status of my order?",
          "Can I change delivery date?",
          "How to get an invoice?",
        ].map((q) => (
          <button
            key={q}
            onClick={() => quickAsk(q)}
            className="px-3 py-1.5 rounded-full text-sm"
            style={{ border: `1px solid ${NAVY}`, color: NAVY }}
          >
            {q}
          </button>
        ))}
      </div>

      {/* chat box */}
      <div
        ref={scrollerRef}
        className="h-[60vh] w-full border rounded-2xl p-3 md:p-4 bg-white overflow-y-auto"
        style={{ borderColor: "#CBD6E2" }}
      >
        {messages.map((m, i) => (
          <Bubble key={i} from={m.from} text={m.text} />
        ))}
        {loading && (
          <div className="mt-2 text-sm opacity-70" style={{ color: NAVY }}>
            The assistant is typing…
          </div>
        )}
      </div>

      {/* input */}
      <div className="mt-3 flex gap-2">
        <textarea
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKey}
          className="flex-1 resize-none rounded-xl border px-3 py-2 outline-none"
          style={{ borderColor: "#CBD6E2" }}
          placeholder="Type your message and press Enter…"
        />
        <button
          onClick={send}
          disabled={loading || !input.trim()}
          className="btn btn-primary"
          style={{ background: NAVY, borderColor: NAVY, opacity: loading || !input.trim() ? 0.7 : 1 }}
        >
          Send
        </button>
      </div>
    </div>
  );
}
