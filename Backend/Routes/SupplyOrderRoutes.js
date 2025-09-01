const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const { requireRole } = require("../middleware/requireRole");
const C = require("../Controllers/SupplyOrderController");

// Guards
const imGuard = [auth, requireRole("inventory_manager")];
const supplierGuard = [auth, requireRole("supplier")];
 




// Supplier guard
const sGuard = [auth, requireRole("supplier")];


// Supplier routes
router.get("/mine", ...supplierGuard, C.listForSupplier);
router.put("/:id/supplier-status", ...supplierGuard, C.supplierUpdateStatus);

// Inventory manager routes
router.get("/suppliers-for/:materialId", ...imGuard, C.suppliersForMaterial);
router.get("/", auth, requireRole("inventory_manager"), C.list);
router.get("/:id", auth, requireRole("inventory_manager"), C.getOne);
router.post("/", auth, requireRole("inventory_manager"), C.create);
router.put("/:id/status", auth, requireRole("inventory_manager"), C.updateStatus);
router.put("/:id", auth, requireRole("inventory_manager"), C.update);
router.delete("/:id", auth, requireRole("inventory_manager"), C.remove);


// then generic
router.get("/", ...imGuard, C.list);
router.get("/:id", ...imGuard, C.getOne);
router.post("/", ...imGuard, C.create);
router.put("/:id/status", ...imGuard, C.updateStatus);
router.put("/:id", ...imGuard, C.update);
router.delete("/:id", ...imGuard, C.remove);
// Inventory manager routes
router.post("/:id/receive", ...imGuard, C.receive);  // <-- add this line


module.exports = router;
