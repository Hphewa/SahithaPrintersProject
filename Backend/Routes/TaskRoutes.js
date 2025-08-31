// Backend/Routes/TaskRoutes.js
const router = require("express").Router();
const ctrl = require("../Controllers/TaskController");

// assignee picker (role-filtered with workload%)
router.get("/assignees", ctrl.assignees);

// order-scoped tasks
router.get("/by-order/:orderId",  ctrl.listByOrder);
router.post("/by-order/:orderId", ctrl.createForOrder);

// single task
router.put("/:id",    ctrl.update);
router.delete("/:id", ctrl.remove);

// auto create next phase (designing→printing→delivery)
router.post("/:id/next-phase", ctrl.nextPhase);

module.exports = router;
