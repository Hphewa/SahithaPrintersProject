// Backend/Routes/TaskRoutes.js
const router = require("express").Router();
const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole");

// existing controller remains
const C = require("../Controllers/TaskController");
// NEW: separate usage controller (so we don't touch TaskController)
const U = require("../Controllers/TaskUsageController");

// Owners/managers assign & manage
router.get("/assignees", auth, requireRole("owner"), C.assignees);
router.get("/by-order/:orderId", auth, C.listByOrder);
router.post("/by-order/:orderId", auth, requireRole("owner"), C.createForOrder);

// Worker/designer “my tasks”
router.get("/for-me", auth, C.listForMe);

// Update/delete a task
router.put("/:id", auth, C.update);
router.delete("/:id", auth, requireRole("owner"), C.remove);

/* ------------------------- NEW: USAGE FLOW ------------------------- */
// Worker/designer submit usage for a task
router.get("/:id/usage", auth, U.getUsage);
router.post("/:id/usage", auth, requireRole(["worker", "designer"]), U.submitUsage);

// Manager inbox + verify
router.get("/usage/inbox", auth, requireRole("inventory_manager"), U.listUsageInbox);
router.put("/usage/:usageId/verify", auth, requireRole("inventory_manager"), U.verifyUsage);
/* ------------------------------------------------------------------ */

module.exports = router;
