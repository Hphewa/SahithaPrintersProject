// Backend/middleware/requireRole.js
const { getRoles } = require("../Controllers/roleProbe");

/**
 * requireRole(required)
 * - required: string | string[]  (e.g. "order_manager" or ["order_manager","owner"])
 *
 * Usage (either import style works):
 *   const requireRole = require("../middleware/requireRole");
 *   // or
 *   const { requireRole } = require("../middleware/requireRole");
 *
 *   router.put("/something", auth, requireRole(["order_manager","owner"]), handler);
 */
function requireRole(required) {
  // normalize required -> array of lower-case strings
  const needed = (Array.isArray(required) ? required : [required])
    .map((r) => String(r || "").toLowerCase().trim())
    .filter(Boolean);

  return async (req, res, next) => {
    try {
      // Must be authenticated first
      const pid = req.user?._id || req.user?.person_id || req.user?.id;
      if (!pid) return res.status(401).json({ message: "Unauthorized" });

      // Try roles from token; fallback to DB probe
      let roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
      if (!roles.length) {
        const probed = await getRoles(pid).catch(() => null);
        roles = (probed && probed.roles) || [];
      }

      // Normalize roles to lower-case strings
      const toName = (r) =>
        String(
          typeof r === "string" ? r : r?.name || r?.role || r?.title || ""
        )
          .toLowerCase()
          .trim();

      const have = roles.map(toName).filter(Boolean);

      // Pass if any required role is present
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

// Export default AND named for compatibility
module.exports = requireRole;
module.exports.requireRole = requireRole;
