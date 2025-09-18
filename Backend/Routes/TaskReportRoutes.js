// Backend/Routes/TaskReportRoutes.js
const router = require("express").Router();
const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole");
const R = require("../Controllers/TaskReportController");

// Owner-only report endpoints
router.get("/",     auth, requireRole("owner"), R.getJSON);
router.get("/pdf",  auth, requireRole("owner"), R.getPDF);

module.exports = router;
