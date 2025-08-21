//Role helper (to detect who logged in)

const Admin = require("../Model/Admin");
const Worker = require("../Model/Worker");
const Supplier = require("../Model/Supplier");
const Customer = require("../Model/Customer");

/**
 * Return a minimal role summary for a person.
 * { roles: [...], primary: string }
 */
async function getRoles(personId) {
  const admin = await Admin.findOne({ person_id: personId }).lean();
  if (admin) return { roles: [admin.admin_role], primary: admin.admin_role };

  const worker = await Worker.findOne({ person_id: personId }).lean();
  if (worker) return { roles: [worker.worker_role], primary: worker.worker_role };

  const supplier = await Supplier.findOne({ person_id: personId }).lean();
  if (supplier) return { roles: ["supplier"], primary: "supplier" };

  const customer = await Customer.findOne({ person_id: personId }).lean();
  if (customer) return { roles: ["customer"], primary: "customer" };

  return { roles: [], primary: "guest" };
}

module.exports = { getRoles };
