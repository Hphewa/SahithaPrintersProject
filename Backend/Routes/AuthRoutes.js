// Backend/Routes/AuthRoutes.js
const express = require("express");
const router = express.Router();
const AuthController = require("../Controllers/AuthController");

// === NEW: multer disk storage under /uploads/workers ===
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const storage = multer.diskStorage({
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
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });



// Register routes
router.post("/register/customer", AuthController.registerCustomer);

// <<< CHANGED: add upload.single('profile_image') so the file arrives in req.file >>>
router.post("/register/worker", upload.single("profile_image"), AuthController.registerWorker);

router.post("/register/admin", AuthController.registerAdmin);
router.post("/register/supplier", AuthController.registerSupplier);

// Universal login
router.post("/login", AuthController.login);

module.exports = router;
