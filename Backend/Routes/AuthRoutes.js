const express = require("express");
const router = express.Router();
const AuthController = require("../Controllers/AuthController");

// Register routes
router.post("/register/customer", AuthController.registerCustomer);
router.post("/register/worker", AuthController.registerWorker);
router.post("/register/admin", AuthController.registerAdmin);
router.post("/register/supplier", AuthController.registerSupplier);

// Universal login
router.post("/login", AuthController.login);

module.exports = router;
