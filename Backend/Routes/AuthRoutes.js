// Backend/Routes/AuthRoutes.js
const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const { requireRole } = require("../middleware/requireRole");
const upload = require("../middleware/upload");               // <- multer instance
const AuthController = require("../Controllers/AuthController");

// Public
router.post("/register/customer", AuthController.registerCustomer);

// Privileged
router.post("/register/worker", auth, requireRole("owner"),  AuthController.registerWorker);
router.post("/register/admin",  auth, requireRole("admin"),  AuthController.registerAdmin);

// Supplier registration WITH file upload
router.post(
  "/register/supplier",
  auth,
  requireRole("inventory_manager"),
  upload.single("document"),            // field name must be "document"
  AuthController.registerSupplier
);

// Login
router.post("/login", AuthController.login);

module.exports = router;
