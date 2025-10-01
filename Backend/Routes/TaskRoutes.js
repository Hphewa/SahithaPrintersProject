const router = require("express").Router();
const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole");


// existing controller remains
const C = require("../Controllers/TaskController");
// NEW: separate usage controller (so we don't touch TaskController)
const U = require("../Controllers/TaskUsageController");

const TaskController = require("../Controllers/TaskController");


// Owners/managers assign & manage
router.get("/assignees", auth, requireRole("owner"), TaskController.assignees);
router.get("/by-order/:orderId", auth, TaskController.listByOrder);
router.post("/by-order/:orderId", auth, requireRole("owner"), TaskController.createForOrder);

// Worker/designer “my tasks”
router.get("/for-me", auth, TaskController.listForMe);

// Single task (needed for notification “Open”)
router.get("/:id", auth, TaskController.getOne);

// Update/delete a task
router.put("/:id", auth, TaskController.update);
router.delete("/:id", auth, requireRole("owner"), TaskController.remove);

/* ------------------------- NEW: USAGE FLOW ------------------------- */
// Worker/designer submit usage for a task
router.get("/:id/usage", auth, U.getUsage);
 router.post("/:id/usage", auth, requireRole("worker"), U.submitUsage);
// Manager inbox + verify
router.get("/usage/inbox", auth, requireRole("inventory_manager"), U.listUsageInbox);
router.put("/usage/:usageId/verify", auth, requireRole("inventory_manager"), U.verifyUsage);
/* ------------------------------------------------------------------ */
/* ---- LIST ALL (owner) ---- */
router.get("/", auth, requireRole("owner"), TaskController.listAll);

module.exports = router;
