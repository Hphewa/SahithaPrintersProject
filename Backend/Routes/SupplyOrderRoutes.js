// Backend/Routes/SupplyOrderRoutes.js
const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const { requireRole } = require("../middleware/requireRole");
const C = require("../Controllers/SupplyOrderController");

// 🔒 All supply-order endpoints require an inventory_manager
const guard = [auth, requireRole("inventory_manager")];

/** Keep the specific route FIRST so it won't be captured by "/:id" */
// specific first
router.get("/suppliers-for/:materialId", ...guard, C.suppliersForMaterial);

// then generic
router.get("/", ...guard, C.list);
router.get("/:id", ...guard, C.getOne);
router.post("/", ...guard, C.create);
router.put("/:id/status", ...guard, C.updateStatus);
router.put("/:id", ...guard, C.update);
router.delete("/:id", ...guard, C.remove);


module.exports = router;
