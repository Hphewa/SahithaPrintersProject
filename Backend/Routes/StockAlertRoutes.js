const router = require("express").Router();
const ctrl = require("../Controllers/StockAlertController");

// Optional: const requireRole = require("../middleware/requireRole");
// Example: router.get("/", requireRole(["admin","inventory_manager","owner"]), ctrl.list);

router.get("/", ctrl.list);
router.post("/:id/ack", ctrl.ack);
router.post("/:id/snooze", ctrl.snooze);
router.post("/:id/resolve", ctrl.resolve);

module.exports = router;
