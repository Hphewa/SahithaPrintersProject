// Backend/middleware/uploadReceipts.js
const path = require("path");
const fs = require("fs");
const multer = require("multer");

const UPLOAD_DIR = path.join(__dirname, "..", "uploads", "receipts");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const stamp = Date.now();
    const safe = file.originalname.replace(/\s+/g, "_");
    cb(null, `${stamp}_${safe}`);
  },
});

const fileFilter = (_req, file, cb) => {
  // allow images & pdf only for payment slips
  const ok = /\.(pdf|png|jpe?g|tif|tiff|webp)$/i.test(file.originalname);
  ok ? cb(null, true) : cb(new Error("Unsupported file type for receipt"), false);
};

module.exports = multer({ storage, fileFilter, limits: { fileSize: 15 * 1024 * 1024 } });
