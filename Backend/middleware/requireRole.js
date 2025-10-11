// Backend/middleware/requireRole.js
const { getRoles } = require("../Controllers/roleProbe");

/**
 * requireRole(required)
 * - required: string | string[]
 *
 * Usage:
 *   const requireRole = require("../middleware/requireRole");
 *   router.put("/x", auth, requireRole(["order_manager","owner"]), handler);
 */
function requireRole(required) {
  const needed = (Array.isArray(required) ? required : [required])
    .map((r) => String(r || "").toLowerCase().trim())
    .filter(Boolean);

  return async (req, res, next) => {
    try {
      // Must be authenticated
      const pid = req.user?._id || req.user?.person_id || req.user?.id;
      if (!pid) return res.status(401).json({ message: "Unauthorized" });

      // Use roles from token; fallback to DB
      let roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
      if (!roles.length) {
        const probed = await getRoles(pid).catch(() => null);
        roles = (probed && probed.roles) || [];
      }

      const toName = (r) =>
        String(typeof r === "string" ? r : r?.name || r?.role || r?.title || "")
          .toLowerCase()
          .trim();

      const have = roles.map(toName).filter(Boolean);
      const ok = needed.some((r) => have.includes(r));
      if (!ok) {
        return res
          .status(403)
          .json({ message: `Forbidden: requires role ${needed.join(" or ")}` });
      }

      next();
    } catch (err) {
      res.status(500).json({ message: err?.message || "Role check failed" });
    }
  };
}

module.exports = requireRole;
module.exports.requireRole = requireRole;
