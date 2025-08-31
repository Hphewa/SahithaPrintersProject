// Backend/Routes/DeliveryRoutes.js
const router = require("express").Router();
const ctrl = require("../Controllers/DeliveryController");
// const { auth } = require("../middleware/auth"); // add if needed

router.post("/by-order/:orderId", /*auth,*/ ctrl.createForOrder);
router.get("/", /*auth,*/ ctrl.list);
router.get("/by-order/:orderId", /*auth,*/ ctrl.getByOrder);
router.get("/:id", /*auth,*/ ctrl.getOne);
router.put("/:id", /*auth,*/ ctrl.update);
router.put("/:id/status", /*auth,*/ ctrl.updateStatus);
router.delete("/:id", /*auth,*/ ctrl.cancel);

module.exports = router;
