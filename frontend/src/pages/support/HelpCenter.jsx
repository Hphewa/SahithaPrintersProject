// src/pages/support/HelpCenter.jsx
import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { FAQS } from "../../data/faqs";

// ✅ Official WhatsApp icon
import { FaWhatsapp } from "react-icons/fa";

// ✅ Footer
import Footer from "../../components/Footer";

const NAVY = "#0B2A6B";
const PILL_BORDER = NAVY;
const ANSWER_BG = "rgba(11, 42, 107, 0.06)";

// ✅ Hero image path from /public
const HERO_IMG = `${process.env.PUBLIC_URL}/printing-hero.jpg`;

// WhatsApp requires E.164 (+94 without leading 0)
const WHATSAPP_E164 = "+94781127322";
const WA_LINK = `https://wa.me/${WHATSAPP_E164.replace(
  "+",
  ""
)}?text=Hi%20Sahitha%20Printers%2C%20I%20need%20help%20with...`;

export default function HelpCenter() {
  const [query, setQuery] = useState("");

  // Hide any FAQ that is about "submit complaint"
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = !q
      ? FAQS
      : FAQS.filter(
          (it) =>
            it.q.toLowerCase().includes(q) || it.a.toLowerCase().includes(q)
        );

    const HIDE = [
      "complaint",
      "submit a complaint",
      "how can i submit a complaint",
    ];
    return base.filter(
      (it) =>
        !HIDE.some(
          (k) =>
            it.q.toLowerCase().includes(k) || it.a.toLowerCase().includes(k)
        )
    );
  }, [query]);

  return (
    <div className="min-h-screen bg-base-100">
      {/* HERO */}
      <section
        className="relative"
        style={{
          backgroundImage: `url(${HERO_IMG})`,
          backgroundSize: "cover",
          backgroundPosition: "center center",
          backgroundRepeat: "no-repeat",
        }}
      >
        {/* Overlay */}
        <div className="bg-white/40">
          <div className="max-w-6xl mx-auto px-4 py-14 text-center">
            <h1
              className="text-3xl md:text-5xl font-semibold"
              style={{ color: NAVY }}
            >
              How can we help you today?
            </h1>
            <p className="mt-3 opacity-80" style={{ color: NAVY }}>
              Ask us a question. Let’s talk your language.
            </p>

            {/* Search */}
            <div className="mt-7 max-w-3xl mx-auto">
              <label
                className="flex items-center gap-3 bg-white rounded-2xl px-4 py-2 shadow-sm"
                style={{ border: `1px solid ${NAVY}`, color: NAVY }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24">
                  <path
                    d="M21 21l-4.3-4.3"
                    stroke="currentColor"
                    strokeWidth="2"
                    fill="none"
                  />
                  <circle
                    cx="11"
                    cy="11"
                    r="7"
                    stroke="currentColor"
                    strokeWidth="2"
                    fill="none"
                  />
                </svg>
                <input
                  type="text"
                  className="grow outline-none bg-transparent placeholder-gray-400"
                  placeholder="Search FAQs…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div
                className="text-sm mt-2 opacity-70"
                style={{ color: NAVY }}
              >
                {filtered.length} result{filtered.length !== 1 ? "s" : ""}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="max-w-5xl mx-auto px-4 py-10">
        <h2
          className="text-2xl md:text-3xl font-semibold text-center mb-8"
          style={{ color: NAVY }}
        >
          Most Common Questions
        </h2>

        <div className="space-y-4">
          {filtered.map((item, idx) => (
            <details key={idx} className="group">
              <summary
                className="list-none cursor-pointer flex items-center justify-between gap-3 px-5 py-3 rounded-full bg-white transition-colors"
                style={{ border: `2px solid ${PILL_BORDER}`, color: NAVY }}
              >
                <span className="text-base md:text-[1.05rem] font-medium truncate">
                  {item.q}
                </span>
                <span
                  className="shrink-0 grid place-items-center rounded-full h-9 w-9"
                  style={{ border: `2px solid ${PILL_BORDER}`, color: NAVY }}
                >
                  <svg
                    className="transition-transform duration-200 group-open:rotate-180"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </span>
              </summary>

              <div className="px-6 md:px-8">
                <div
                  className="prose prose-slate max-w-none mt-4 rounded-2xl px-4 md:px-6 py-4"
                  style={{ background: ANSWER_BG }}
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {item.a}
                  </ReactMarkdown>
                </div>
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* Personalized help — ONLY WhatsApp */}
      <section className="bg-base-200">
        <div className="max-w-6xl mx-auto px-4 py-12">
          <h3
            className="text-center text-2xl font-semibold mb-8"
            style={{ color: NAVY }}
          >
            Do you need personal help?
          </h3>

          {/* ✅ Center the single card */}
          <div className="flex justify-center">
            <div
              className="rounded-2xl bg-white border p-6 text-center w-full max-w-md"
              style={{ borderColor: NAVY }}
            >
              <FaWhatsapp
                size={40}
                className="mx-auto mb-3"
                style={{ color: "#25D366" }}
              />
              <h4 className="font-semibold mb-1" style={{ color: NAVY }}>
                Chat with us on WhatsApp
              </h4>
              <p className="opacity-70 mb-4" style={{ color: NAVY }}>
                Quick answers about quotations, orders, artwork, and delivery.
              </p>
              <a
                href={WA_LINK}
                target="_blank"
                rel="noreferrer"
                className="btn"
                style={{
                  backgroundColor: NAVY,
                  borderColor: NAVY,
                  color: "#fff",
                }}
              >
                Start WhatsApp Chat
              </a>
              <div
                className="mt-3 text-sm opacity-70"
                style={{ color: NAVY }}
              >
                {WHATSAPP_E164}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <section className="bg-base-100 border-t">
        <Footer />
      </section>
    </div>
  );
}
