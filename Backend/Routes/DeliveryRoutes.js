// Backend/Routes/DeliveryRoutes.js
const router = require("express").Router();
const ctrl = require("../Controllers/DeliveryController");

// Make the auth import robust: supports either `module.exports = auth` or `exports.auth = auth`
let auth = require("../middleware/auth");
auth = auth?.auth || auth; // if file exported { auth }, use it; otherwise use default
if (typeof auth !== "function") {
  console.error("Expected ../middleware/auth to export a function. Got:", auth);
  throw new Error("middleware/auth must export a function (default or { auth })");
}


/* ──────────────────────────────────────────────────────────────
 * Routes
 * ────────────────────────────────────────────────────────────── */

// owner assigns a delivery
router.post("/by-order/:orderId", auth, ctrl.createForOrder);

// owner / ops list
router.get("/", auth, ctrl.list);

// delivery person's list (MINE)
router.get("/for-me", auth, ctrl.listForMe);

// lookups
router.get("/by-order/:orderId", auth, ctrl.getByOrder);
router.get("/:id", auth, ctrl.getOne);

// edits / status changes
router.put("/:id", auth, ctrl.update);
router.put("/:id/status", auth, ctrl.updateStatus);

// success + reasoned cancel
router.put("/:id/complete", auth, ctrl.complete);
router.put("/:id/cancel", auth, ctrl.cancelWithReason);

// legacy cancel
router.delete("/:id", auth, ctrl.cancel);

module.exports = router;
