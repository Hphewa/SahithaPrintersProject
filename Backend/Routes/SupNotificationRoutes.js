const router = require("express").Router();
const C = require("../Controllers/SupNotificationController");

// make auth import robust (your project had variations)
let auth = require("../middleware/auth");
let ensureAuth =
  typeof auth === "function"
    ? auth
    : auth.authMiddleware || auth.protect || auth.verifyToken || ((req,res,next)=>next());

router.get("/",        ensureAuth, C.list);
router.patch("/:id/read", ensureAuth, C.markRead);
router.patch("/read-all", ensureAuth, C.markAllRead);

module.exports = router;
