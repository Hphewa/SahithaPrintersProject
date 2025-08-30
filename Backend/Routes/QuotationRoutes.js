// Backend/Routes/QuotationRoutes.js
const router = require("express").Router();
const upload = require("../middleware/upload");
const ctrl   = require("../Controllers/QuotationController");

// NOTE: specific before '/:id'
router.get("/by-customer/:customerId", ctrl.byCustomer);

router.post("/", upload.single("designFile"), ctrl.create);
router.get("/",  ctrl.getAll);
router.get("/:id", ctrl.getOne);

router.put("/:id/price",  ctrl.setPrice);
router.put("/:id/status", ctrl.updateStatus);

// ⬇️ customer edit (multipart supported)
router.put("/:id", upload.single("designFile"), ctrl.updateCustomer);

router.delete("/:id", ctrl.remove);

module.exports = router;
