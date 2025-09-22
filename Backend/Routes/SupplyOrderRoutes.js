// Backend/Routes/SupplyOrderRoutes.js
const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole"); // default export
const upload = require("../middleware/upload");
const C = require("../Controllers/SupplyOrderController");

// Guards
const imGuard = [auth, requireRole("inventory_manager")];
const supplierGuard = [auth, requireRole("supplier")];

/* ---------------- Supplier routes ---------------- */
router.get("/mine", ...supplierGuard, C.listForSupplier);
router.get("/:id/mine", ...supplierGuard, C.getOneForSupplier); // <-- add this line
router.put("/:id/supplier-status", ...supplierGuard, C.supplierUpdateStatus);
router.put("/:id/payments/:kind/verify", ...supplierGuard, C.verifyPayment);

/* ---------------- Inventory manager routes ---------------- */
router.get("/suppliers-for/:materialId", ...imGuard, C.suppliersForMaterial);

router.get("/", ...imGuard, C.list);
router.get("/:id", ...imGuard, C.getOne);
router.post("/", ...imGuard, C.create);
router.put("/:id/status", ...imGuard, C.updateStatus);
router.put("/:id", ...imGuard, C.update);
router.delete("/:id", ...imGuard, C.remove);
router.post("/:id/receive", ...imGuard, C.receive);

/* Payments upload (IM) */
router.post(
  "/:id/payments/advance",
  ...imGuard,
  upload.single("supplyAdvanceReceipt"),
  C.uploadAdvancePayment
);
router.post(
  "/:id/payments/final",
  ...imGuard,
  upload.single("supplyFinalReceipt"),
  C.uploadFinalPayment
);

module.exports = router;
