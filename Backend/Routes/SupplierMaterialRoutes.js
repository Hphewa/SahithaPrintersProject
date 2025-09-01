// Backend/Routes/SupplierMaterialRoutes.js
const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const { requireRole } = require("../middleware/requireRole");
const C = require("../Controllers/SupplierMaterialController");

// inventory manager can view any supplier's list
router.get("/by-supplier/:id", auth, requireRole("inventory_manager"), C.listBySupplier);

// supplier can view their own list
router.get("/my", auth, requireRole("supplier"), C.listMine);

module.exports = router;
