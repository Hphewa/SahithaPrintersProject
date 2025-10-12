// Backend/Routes/SupplierMaterialRoutes.js
const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const { requireRole } = require("../middleware/requireRole");
const C = require("../Controllers/SupplierMaterialController");

// inventory manager can view any supplier's list
router.get("/by-supplier/:id", auth, requireRole("inventory_manager"), C.listBySupplier);

// supplier: list/create/update/delete MY links  ✅ all on /my
router.get("/my",        auth, requireRole("supplier"), C.listMine);
router.post("/my",       auth, requireRole("supplier"), C.createMine);
router.put("/my/:id",    auth, requireRole("supplier"), C.updateMine);
router.delete("/my/:id", auth, requireRole("supplier"), C.deleteMine);

module.exports = router;
