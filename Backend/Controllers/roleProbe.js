// Backend/Controllers/roleProbe.js

/**
 * Role utilities & guards
 * - attachUserRoles: fills req.user.role/roles from DB if missing
 * - requireAuth: ensures a logged-in user (req.user._id exists)
 * - requireRole: ensures user has one of the allowed roles
 */

const Admin = require("../Model/Admin");
const Worker = require("../Model/Worker");
const Supplier = require("../Model/Supplier");
const Customer = require("../Model/Customer");

/* ---------------------------- ROLE LOOKUP ---------------------------- */

async function getRoles(personId) {
  // Admin first (owner / order_manager / inventory_manager)
  const admin = await Admin.findOne({ person_id: personId }).lean();
  if (admin) {
    return {
      primary: admin.admin_role,
      roles: [admin.admin_role],
      admin_role: admin.admin_role,
    };
  }

  // Worker (if you use custom worker roles)
  const worker = await Worker.findOne({ person_id: personId }).lean();
  if (worker) {
    return {
      primary: worker.worker_role,
      roles: [worker.worker_role],
      worker_role: worker.worker_role,
    };
  }

  // Supplier
  const supplier = await Supplier.findOne({ person_id: personId }).lean();
  if (supplier) return { primary: "supplier", roles: ["supplier"] };

  // Customer
  const customer = await Customer.findOne({ person_id: personId }).lean();
  if (customer) return { primary: "customer", roles: ["customer"] };

  return { primary: "guest", roles: [] };
}

/**
 * If JWT didn’t include role info, look it up and attach:
 *   req.user.role  (primary)
 *   req.user.roles (array)
 *   req.user.admin_role / worker_role when applicable
 */
exports.attachUserRoles = async (req, _res, next) => {
  try {
    if (!req.user?._id) return next();

    const hasRoleFields =
      req.user.role ||
      req.user.admin_role ||
      req.user.worker_role ||
      (Array.isArray(req.user.roles) && req.user.roles.length > 0);

    if (!hasRoleFields) {
      const summary = await getRoles(req.user._id);
      req.user.role = summary.primary || null;
      req.user.roles = summary.roles || [];
      if (summary.admin_role) req.user.admin_role = summary.admin_role;
      if (summary.worker_role) req.user.worker_role = summary.worker_role;
    } else {
      // normalize to always have roles[]
      if (!Array.isArray(req.user.roles)) {
        const derived =
          req.user.roles ||
          [req.user.role].filter(Boolean) ||
          [req.user.admin_role].filter(Boolean) ||
          [];
        req.user.roles = derived;
      }
      if (!req.user.role) {
        req.user.role =
          req.user.admin_role || req.user.worker_role || req.user.roles[0] || null;
      }
    }
    next();
  } catch (err) {
    console.error("attachUserRoles error:", err.message);
    next();
  }
};

/* ---------------------------- AUTH GUARDS ---------------------------- */

exports.requireAuth = (req, res, next) => {
  if (!req.user?._id) return res.status(401).json({ message: "Unauthorized" });
  next();
};

function resolvePrimaryRole(user) {
  return user?.role || user?.admin_role || user?.worker_role || null;
}

exports.requireRole = (allowed) => (req, res, next) => {
  const primary = resolvePrimaryRole(req.user);
  const roles = Array.isArray(req.user?.roles) ? req.user.roles : (primary ? [primary] : []);
  const ok = (primary && allowed.includes(primary)) || roles.some((r) => allowed.includes(r));
  if (!ok) return res.status(403).json({ message: "Forbidden" });
  next();
};

/* ---------------------------- EXPORTS ---------------------------- */
exports.getRoles = getRoles;
