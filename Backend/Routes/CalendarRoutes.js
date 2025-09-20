// Backend/Routes/CalendarRoutes.js
const express = require("express");
const router = express.Router();
const { listSupplyCalendar } = require("../Controllers/CalendarController");
const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole");

// Allow supplier, inventory_manager, owner
router.get(
  "/supply",
  auth,
  requireRole(["supplier", "inventory_manager", "owner"]),
  listSupplyCalendar
);

module.exports = router;
