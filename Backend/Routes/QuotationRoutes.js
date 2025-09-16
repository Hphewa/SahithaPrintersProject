const router = require("express").Router();
const upload = require("../middleware/upload");
const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole");
const ctrl = require("../Controllers/QuotationController");

// NOTE: keep specific routes before '/:id'
router.get("/by-customer/:customerId", auth, requireRole("customer"), ctrl.byCustomer);

router.post("/", auth, requireRole("customer"), upload.single("designFile"), ctrl.create);
router.get("/", auth, ctrl.getAll);
router.get("/:id", auth, ctrl.getOne);

// Price & status can be done by owner OR order_manager
router.put("/:id/price", auth, requireRole(["owner", "order_manager"]), ctrl.setPrice);
router.put("/:id/status", auth, requireRole(["owner", "order_manager"]), ctrl.updateStatus);

// customer edit (multipart supported)
router.put("/:id", auth, requireRole("customer"), upload.single("designFile"), ctrl.updateCustomer);

router.delete("/:id", auth, requireRole(["owner", "order_manager", "customer"]), ctrl.remove);

router.put("/:id/manager", auth, requireRole(["owner", "order_manager"]), ctrl.updateByManager);


module.exports = router;
