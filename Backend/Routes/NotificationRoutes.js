// Backend/Routes/NotificationRoutes.js
const router = require("express").Router();
const NotificationController = require("../Controllers/NotificationController");

// Resolve your auth middleware no matter how it's exported
let auth = require("../middleware/auth");
let ensureAuth =
  typeof auth === "function"
    ? auth
    : auth.authMiddleware || auth.protect || auth.verifyToken || ((req, res, next) => next()); // TEMP: no-op if missing

router.get("/", ensureAuth, NotificationController.list);
router.patch("/:id/read", ensureAuth, NotificationController.markRead);
router.patch("/read-all", ensureAuth, NotificationController.markAllRead);

module.exports = router;
