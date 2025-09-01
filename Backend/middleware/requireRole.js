// Backend/middleware/requireRole.js
const { getRoles } = require("../Controllers/roleProbe");

function requireRole(roleName) {
  return async (req, res, next) => {
    try {
      const pid = req.user?.person_id || req.user?._id; // support either shape
      if (!pid) return res.status(401).json({ message: "Unauthorized" });

      const { roles = [] } = await getRoles(pid);
      if (!roles.includes(roleName)) {
        return res.status(403).json({ message: `Forbidden: requires role ${roleName}` });
      }
      next();
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  };
}

module.exports = { requireRole };
