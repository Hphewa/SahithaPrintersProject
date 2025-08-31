// Backend/Routes/TaskRoutes.js
const router = require("express").Router();
const ctrl = require("../Controllers/TaskController");

router.get("/assignees", ctrl.assignees);
router.get("/by-order/:orderId",  ctrl.listByOrder);
router.post("/by-order/:orderId", ctrl.createForOrder);
router.put("/:id",    ctrl.update);
router.delete("/:id", ctrl.remove);

module.exports = router;
