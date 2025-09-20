// Backend/Routes/AuthRoutes.js
const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole"); // <-- default export

// Shared multer instance you already have (e.g., for supplier docs)
const upload = require("../middleware/upload");

const AuthController = require("../Controllers/AuthController");

// ==== Worker-specific multer (stores under /uploads/workers) ====
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const workerStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(__dirname, "..", "uploads", "workers");
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "");
    const name = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, name);
  },
});

// NOTE: different variable name to avoid redeclaration
const workerUpload = multer({
  storage: workerStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

// -------------------- Public / Basic registrations --------------------
router.post("/register/customer", AuthController.registerCustomer);

// -------------------- Privileged registrations --------------------
// (Do auth/role check BEFORE multer to avoid saving files for unauthorized users)
router.post(
  "/register/worker",
  auth,
  requireRole("owner"),
  workerUpload.single("profile_image"),
  AuthController.registerWorker
);

router.post(
  "/register/admin",
  auth,
  requireRole("admin"),
  AuthController.registerAdmin
);

router.post(
  "/register/supplier",
  auth,
  requireRole("inventory_manager"),
  upload.single("document"), // field name must be "document"
  AuthController.registerSupplier
);

// -------------------- Login --------------------
router.post("/login", AuthController.login);

// -------------------- Change password (self) --------------------
// body: { currentPassword, newPassword }
router.put("/change-password", auth, AuthController.changeMyPassword);

module.exports = router;
