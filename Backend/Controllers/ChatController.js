// Backend/Controllers/ChatController.js
// CommonJS version, safe for your current app structure

const OpenAI = require("openai");

// ✅ If you don't want .env, hardcode the key here.
//    ⚠️ Replace ONLY the value below with your real key.
//    Do NOT commit your real key to a public repo.
const client = new OpenAI({
  apiKey: "PASTE_YOUR_OPENAI_API_KEY_HERE",
  timeout: 20_000, // 20s request timeout
});

// Short, shop-specific system prompt
const SYSTEM_PROMPT = `
You are the helpful virtual assistant for "Sahitha Printers" in Pannipitiya.
Answer clearly and briefly about:
- products, quotations, orders, statuses, delivery dates, invoices
- how to place an order, payments (advance/final), and delivery process
If you don't know, ask for details or suggest contacting support (011 284 1251).
`;

async function chatWithAi(req, res) {
  try {
    // Basic input validation
    const { messages } = req.body;
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "messages[] required" });
    }

    // Ensure message objects have role & content
    const sanitized = messages
      .filter(m => m && typeof m.content === "string" && typeof m.role === "string")
      .map(m => ({ role: m.role, content: m.content.trim() }))
      .slice(-12); // keep last 12 to control context size

    // OpenAI call
    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...sanitized],
      temperature: 0.3,
      max_tokens: 400,
    });

    const reply =
      completion?.choices?.[0]?.message?.content?.trim() ||
      "Sorry, I couldn't generate a reply.";

    return res.json({ reply });
  } catch (err) {
    // Send a friendly fallback and log server-side
    console.error("AI chat error:", err?.response?.data || err);
    return res.status(200).json({
      reply:
        "⚠️ Sorry—I'm having trouble replying right now. Please try again in a moment or call 011 284 1251.",
    });
  }
}

module.exports = { chatWithAi };
