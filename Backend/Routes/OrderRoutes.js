// Backend/Routes/OrderRoutes.js
const router = require("express").Router();
const uploadReceipts = require("../middleware/uploadReceipts");
const ctrl = require("../Controllers/OrderController");

// For customer order form
router.get("/bank-accounts", ctrl.getBankAccounts);
router.get("/confirmables", ctrl.listConfirmables);

// Customer creates order from accepted quotation
router.post("/", uploadReceipts.single("advanceReceipt"), ctrl.create);

// Lists / details
router.get("/", ctrl.getAll);
router.get("/:id", ctrl.getOne);

// Manager updates workflow status
router.put("/:id/status", ctrl.updateStatus);
+router.put("/:id/mark-ready", ctrl.markReady);   // <-- FIX

// Customer uploads final payment when order is ready
router.put("/:id/final-payment", uploadReceipts.single("finalReceipt"), ctrl.uploadFinalPayment);

// Manager verifies advance/final payment
router.put("/:id/verify-payment", ctrl.verifyPayment);

// (optional) delete
router.delete("/:id", ctrl.remove);

module.exports = router;
