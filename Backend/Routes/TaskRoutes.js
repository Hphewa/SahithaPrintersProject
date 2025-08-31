// Backend/Routes/TaskRoutes.js
const router = require("express").Router();
const ctrl = require("../Controllers/TaskController");
const auth = require("../middleware/auth"); // path is correct for your tree

router.get("/assignees", ctrl.assignees);
router.get("/by-order/:orderId", ctrl.listByOrder);
router.post("/by-order/:orderId", ctrl.createForOrder);
router.put("/:id", ctrl.update);
router.delete("/:id", ctrl.remove);

// NEW endpoints for worker/designer
router.get("/for-me", auth, ctrl.listForMe);
router.post("/:taskId/usage", auth, ctrl.saveMaterialUsage);
router.get("/:taskId/usage", auth, ctrl.getMaterialUsage);

module.exports = router;
