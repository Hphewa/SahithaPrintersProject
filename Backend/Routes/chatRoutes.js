// Backend/Routes/chatRoutes.js
const express = require("express");
const router = express.Router();

// ✅ Correct casing & path
const { chatWithAi } = require("../Controllers/ChatController");

// Health check
router.get("/health", (_req, res) => res.json({ ok: true }));

// Send a message to the bot
router.post("/message", chatWithAi);

module.exports = router;
