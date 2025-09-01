// Backend/Routes/TaskRoutes.js
const router = require("express").Router();
const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole");
const C = require("../Controllers/TaskController");

// Owners/managers assign & manage
router.get("/assignees", auth, requireRole("owner"), C.assignees);
router.get("/by-order/:orderId", auth, C.listByOrder);
router.post("/by-order/:orderId", auth, requireRole("owner"), C.createForOrder);

// Worker/designer “my tasks”
router.get("/for-me", auth, C.listForMe);

// Update/delete a task
router.put("/:id", auth, C.update);
router.delete("/:id", auth, requireRole("owner"), C.remove);

module.exports = router;
