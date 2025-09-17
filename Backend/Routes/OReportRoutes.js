// Backend/Routes/OReportRoutes.js
const router = require("express").Router();
const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole");
const ctrl = require("../Controllers/OReportController");

router.get("/monthly", auth, requireRole(["order_manager", "owner"]), ctrl.monthly);

module.exports = router;
