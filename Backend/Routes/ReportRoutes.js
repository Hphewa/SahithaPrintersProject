// Backend/Routes/ReportRoutes.js
const router = require("express").Router();
const ctrl = require("../Controllers/ReportController");

// Example: GET /api/reports/inventory-monthly?month=2025-09
router.get("/inventory-monthly", ctrl.inventoryMonthly);

module.exports = router;
