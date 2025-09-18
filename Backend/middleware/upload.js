// Backend/middleware/upload.js
const path = require("path");
const fs = require("fs");
const multer = require("multer");

function ensure(dir) { fs.mkdirSync(dir, { recursive: true }); return dir; }

const storage = multer.diskStorage({
  destination: (_req, file, cb) => {
    const map = {
      designFile: "designs",
      document: "supplierDoc",
      finalReceipt: "receipts",
      advanceReceipt: "receipts",
      supplyAdvanceReceipt: "receipts", // NEW: supply-order receipts
      supplyFinalReceipt: "receipts",   // NEW: supply-order receipts
      image: "products",
    };
    const sub = map[file.fieldname] || "misc";
    const dest = ensure(path.join(__dirname, "..", "uploads", sub));
    cb(null, dest);
  },
  filename: (_req, file, cb) => {
    const stamp = Date.now();
    const safe = (file.originalname || "file")
      .replace(/\s+/g, "-")
      .replace(/[^a-zA-Z0-9.\-_]/g, "");
    cb(null, `${stamp}_${safe}`);
  },
});

const fileFilter = (_req, file, cb) => {
  const ok = /\.(pdf|png|jpg|jpeg|doc|docx)$/i.test(file.originalname || "");
  ok ? cb(null, true) : cb(new Error("Unsupported file type"), false);
};

module.exports = multer({
  storage,
  fileFilter,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
});
