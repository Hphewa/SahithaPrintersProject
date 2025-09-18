const router = require("express").Router();
const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole");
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

module.exports = router;
