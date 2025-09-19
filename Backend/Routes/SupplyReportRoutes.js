// Backend/Routes/SupplyReportRoutes.js
const express = require("express");
const router = express.Router();

const SupplyReportController = require("../Controllers/SupplyReportController");

router.get("/monthly", /* requireAuth, */ SupplyReportController.monthly);


module.exports = router;
