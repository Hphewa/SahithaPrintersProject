const router = require("express").Router();
const uploadReceipts = require("../middleware/uploadReceipts");
const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole");
const ctrl = require("../Controllers/OrderController");

// For customer order form
router.get("/bank-accounts", auth, ctrl.getBankAccounts);

// Owner or Order Manager can view confirmables
router.get("/confirmables", auth, requireRole(["owner", "order_manager"]), ctrl.listConfirmables);

// Customer creates order from accepted quotation
router.post("/", auth, requireRole("customer"), uploadReceipts.single("advanceReceipt"), ctrl.create);

// Lists & details
router.get("/", auth, ctrl.getAll);
router.get("/:id", auth, ctrl.getOne);

// Manager updates workflow (owner OR order_manager)
router.put("/:id/status", auth, requireRole(["owner", "order_manager"]), ctrl.updateStatus);
router.put("/:id/mark-ready", auth, requireRole(["owner", "order_manager"]), ctrl.markReady);

// Customer uploads final payment when order is ready
router.put("/:id/final-payment", auth, requireRole("customer"), uploadReceipts.single("finalReceipt"), ctrl.uploadFinalPayment);

// Manager verifies payments (owner OR order_manager)
router.put("/:id/verify-payment", auth, requireRole(["owner", "order_manager"]), ctrl.verifyPayment);

router.delete("/:id", auth, ctrl.remove);

router.put("/:id",auth,requireRole(["customer"]),uploadReceipts.single("advanceReceipt"),ctrl.updateCustomerDraft);

module.exports = router;
