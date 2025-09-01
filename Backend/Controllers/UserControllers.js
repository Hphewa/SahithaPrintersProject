// Controllers/UserControllers.js
const Person = require("../Model/Person");
const Customer = require("../Model/Customer");
const Worker = require("../Model/Worker");
const Admin = require("../Model/Admin");
const Supplier = require("../Model/Supplier");
const { getRoles } = require("./roleProbe");
const SupplierMaterial = require("../Model/SupplierMaterial");
const RawMaterial = require("../Model/RawMaterial");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");


// ----------------- helpers -----------------
function parseListParams(req) {
  const page  = Math.max(1, parseInt(req.query.page || "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || "10", 10)));
  const sort  = (req.query.sort || "-createdAt").toString(); // e.g., "first_name" or "-createdAt"
  const q     = (req.query.q || "").trim();
  return { page, limit, skip: (page - 1) * limit, sort, q };
}

function okList(res, { items, total, page, limit }) {
  return res.json({
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
    data: items,
  });
}

function handleMongooseError(res, err) {
  if (err?.code === 11000) {
    return res.status(409).json({ message: "Duplicate key (likely email already in use)" });
  }
  return res.status(500).json({ message: err.message });
}

// ============ PERSONS (users) ============
exports.listPersons = async (req, res) => {
  try {
    const { page, limit, skip, sort, q } = parseListParams(req);
    const filter = {};
    if (q) {
      const rx = new RegExp(q, "i");
      filter.$or = [{ usermail: rx }, { status: rx }];
    }

    const [rows, total] = await Promise.all([
      Person.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Person.countDocuments(filter),
    ]);

    // attach roles for each person
    const data = await Promise.all(
      rows.map(async (p) => {
        const { roles, primary } = await getRoles(p._id);
        return { ...p, roles, primary };
      })
    );

    return okList(res, { items: data, total, page, limit });
  } catch (err) {
    return handleMongooseError(res, err);
  }
};

exports.getPerson = async (req, res) => {
  try {
    const person = await Person.findById(req.params.personId).lean();
    if (!person) return res.status(404).json({ message: "Person not found" });
    const { roles, primary } = await getRoles(person._id);
    return res.json({ ...person, roles, primary });
  } catch (err) {
    return handleMongooseError(res, err);
  }
};

// ============ CUSTOMERS ============
exports.listCustomers = async (req, res) => {
  try {
    const { page, limit, skip, sort, q } = parseListParams(req);
    const filter = {};
    if (q) {
      const rx = new RegExp(q, "i");
      filter.$or = [{ first_name: rx }, { last_name: rx }, { phone_number: rx }];
    }

    const [items, total] = await Promise.all([
      Customer.find(filter)
        .populate("person_id", "usermail status")
        .sort(sort).skip(skip).limit(limit).lean(),
      Customer.countDocuments(filter),
    ]);

    return okList(res, { items, total, page, limit });
  } catch (err) {
    return handleMongooseError(res, err);
  }
};

exports.getCustomer = async (req, res) => {
  try {
    const item = await Customer.findById(req.params.id)
      .populate("person_id", "usermail status")
      .lean();
    if (!item) return res.status(404).json({ message: "Customer not found" });
    return res.json(item);
  } catch (err) {
    return handleMongooseError(res, err);
  }
};

// ============ WORKERS ============
exports.listWorkers = async (req, res) => {
  try {
    const { page, limit, skip, sort, q } = parseListParams(req);
    const filter = {};
    if (q) {
      const rx = new RegExp(q, "i");
      filter.$or = [{ name: rx }, { phone_number: rx }, { worker_role: rx }];
    }

    const [items, total] = await Promise.all([
      Worker.find(filter)
        .populate("person_id", "usermail status")
        .sort(sort).skip(skip).limit(limit).lean(),
      Worker.countDocuments(filter),
    ]);

    return okList(res, { items, total, page, limit });
  } catch (err) {
    return handleMongooseError(res, err);
  }
};

exports.getWorker = async (req, res) => {
  try {
    const item = await Worker.findById(req.params.id)
      .populate("person_id", "usermail status")
      .lean();
    if (!item) return res.status(404).json({ message: "Worker not found" });
    return res.json(item);
  } catch (err) {
    return handleMongooseError(res, err);
  }
};

// ============ ADMINS ============
exports.listAdmins = async (req, res) => {
  try {
    const { page, limit, skip, sort, q } = parseListParams(req);
    const filter = {};
    if (q) {
      const rx = new RegExp(q, "i");
      filter.$or = [{ name: rx }, { phone_number: rx }, { admin_role: rx }];
    }

    const [items, total] = await Promise.all([
      Admin.find(filter)
        .populate("person_id", "usermail status")
        .sort(sort).skip(skip).limit(limit).lean(),
      Admin.countDocuments(filter),
    ]);

    return okList(res, { items, total, page, limit });
  } catch (err) {
    return handleMongooseError(res, err);
  }
};

exports.getAdmin = async (req, res) => {
  try {
    const item = await Admin.findById(req.params.id)
      .populate("person_id", "usermail status")
      .lean();
    if (!item) return res.status(404).json({ message: "Admin not found" });
    return res.json(item);
  } catch (err) {
    return handleMongooseError(res, err);
  }
};

// ============ SUPPLIERS ============
exports.listSuppliers = async (req, res) => {
  try {
    const { page, limit, skip, sort, q } = parseListParams(req);
    const filter = {};
    if (q) {
      const rx = new RegExp(q, "i");
      filter.$or = [{ name: rx }, { company_name: rx }, { phone_number: rx }];
    }

    const [items, total] = await Promise.all([
      Supplier.find(filter)
        .populate("person_id", "usermail status")
        .sort(sort).skip(skip).limit(limit).lean(),
      Supplier.countDocuments(filter),
    ]);

    return okList(res, { items, total, page, limit });
  } catch (err) {
    return handleMongooseError(res, err);
  }
};

exports.getSupplier = async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.params.id)
      .populate("person_id", "usermail status")
      .lean();
    if (!supplier) return res.status(404).json({ message: "Supplier not found" });

    // ⬇️ NEW: include linked items (with material info)
    const items = await SupplierMaterial.find({ supplier: supplier._id })
      .populate("material", "name category description")
      .lean();

    return res.json({ ...supplier, items });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// ============ UPDATE / DELETE ============
// PERSONS
exports.updatePerson = async (req, res) => {
  try {
    const allowed = ["usermail", "status"]; // extend if needed
    const payload = {};
    for (const k of allowed) {
      if (k in req.body) {
        payload[k] = k === "usermail" && typeof req.body[k] === "string"
          ? req.body[k].trim().toLowerCase()
          : req.body[k];
      }
    }

    const updated = await Person.findByIdAndUpdate(
      req.params.personId,
      { $set: payload },
      { new: true, runValidators: true, lean: true }
    );
    if (!updated) return res.status(404).json({ message: "Person not found" });
    res.json(updated);
  } catch (err) {
    handleMongooseError(res, err);
  }
};

// Soft delete person (disable account)
exports.softDeletePerson = async (req, res) => {
  try {
    const updated = await Person.findByIdAndUpdate(
      req.params.personId,
      { $set: { status: "disabled", disabledAt: new Date() } },
      { new: true, lean: true }
    );
    if (!updated) return res.status(404).json({ message: "Person not found" });
    res.json({ message: "Person disabled (soft deleted)", person: updated });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// CUSTOMERS
exports.updateCustomer = async (req, res) => {
  try {
    const allowed = ["first_name", "last_name", "phone_number"];
    const payload = {};
    for (const k of allowed) if (k in req.body) payload[k] = req.body[k];

    const updated = await Customer.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    ).populate("person_id", "usermail status").lean();

    if (!updated) return res.status(404).json({ message: "Customer not found" });
    res.json(updated);
  } catch (err) {
    handleMongooseError(res, err);
  }
};

exports.deleteCustomer = async (req, res) => {
  try {
    const existing = await Customer.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ message: "Customer not found" });

    await Customer.deleteOne({ _id: req.params.id });

    // Disable Person if no other roles exist
    const pid = existing.person_id;
    const hasOther =
      (await Admin.exists({ person_id: pid })) ||
      (await Worker.exists({ person_id: pid })) ||
      (await Supplier.exists({ person_id: pid }));
    if (!hasOther) {
      await Person.updateOne({ _id: pid }, { $set: { status: "disabled", disabledAt: new Date() } });
    }

    res.json({ message: "Customer deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateWorker = async (req, res) => {
  try {
    const allowed = ["name", "worker_role", "phone_number", "address", "nic", "image_url"]; // <-- added
    const payload = {};
    for (const k of allowed) if (k in req.body) payload[k] = req.body[k];

    const updated = await Worker.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    ).populate("person_id", "usermail status").lean();

    if (!updated) return res.status(404).json({ message: "Worker not found" });
    res.json(updated);
  } catch (err) {
    handleMongooseError(res, err);
  }
};


exports.deleteWorker = async (req, res) => {
  try {
    const existing = await Worker.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ message: "Worker not found" });

    await Worker.deleteOne({ _id: req.params.id });

    const pid = existing.person_id;
    const hasOther =
      (await Admin.exists({ person_id: pid })) ||
      (await Supplier.exists({ person_id: pid })) ||
      (await Customer.exists({ person_id: pid }));
    if (!hasOther) {
      await Person.updateOne({ _id: pid }, { $set: { status: "disabled", disabledAt: new Date() } });
    }

    res.json({ message: "Worker deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ADMINS
exports.updateAdmin = async (req, res) => {
  try {
    const allowed = ["name", "admin_role", "phone_number"];
    const payload = {};
    for (const k of allowed) if (k in req.body) payload[k] = req.body[k];

    const updated = await Admin.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    ).populate("person_id", "usermail status").lean();

    if (!updated) return res.status(404).json({ message: "Admin not found" });
    res.json(updated);
  } catch (err) {
    handleMongooseError(res, err);
  }
};

exports.deleteAdmin = async (req, res) => {
  try {
    const existing = await Admin.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ message: "Admin not found" });

    await Admin.deleteOne({ _id: req.params.id });

    const pid = existing.person_id;
    const hasOther =
      (await Worker.exists({ person_id: pid })) ||
      (await Supplier.exists({ person_id: pid })) ||
      (await Customer.exists({ person_id: pid }));
    if (!hasOther) {
      await Person.updateOne({ _id: pid }, { $set: { status: "disabled", disabledAt: new Date() } });
    }

    res.json({ message: "Admin deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// SUPPLIERS
exports.updateSupplier = async (req, res) => {
  const session = await mongoose.startSession();
  await session.startTransaction();

  const fail = async (code, message, extra = {}) => {
    try { await session.abortTransaction(); } catch {}
    session.endSession();
    return res.status(code).json({ message, ...extra });
  };

  try {
    const supplierId = req.params.id;
    const supplier = await Supplier.findById(supplierId).session(session);
    if (!supplier) return fail(404, "Supplier not found");

    // Parse items (array or JSON string when using multipart)
    let items = undefined; // undefined means "don’t touch items"
    if (req.body.items !== undefined) {
      if (Array.isArray(req.body.items)) {
        items = req.body.items;
      } else if (typeof req.body.items === "string" && req.body.items.trim()) {
        try { items = JSON.parse(req.body.items); } catch { items = []; }
      } else {
        items = []; // explicitly empty means "clear all"
      }
    }

    // Fields editable on Supplier
    const set = {};
    const fields = ["name", "company_name", "phone_number", "address", "nic", "supply_category"];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) set[f] = req.body[f];
    });

    // Email change (update both Supplier.email & Person.usermail)
    if (typeof req.body.email === "string" && req.body.email.trim()) {
      set.email = req.body.email.trim().toLowerCase();
      await Person.updateOne(
        { _id: supplier.person_id },
        { $set: { usermail: set.email } },
        { session }
      );
    }

    // Optional password change
    if (typeof req.body.new_password === "string" && req.body.new_password.length >= 6) {
      const hash = await bcrypt.hash(req.body.new_password, 12);
      await Person.updateOne(
        { _id: supplier.person_id },
        { $set: { password_hash: hash } },
        { session }
      );
    }

    // New uploaded document (req.file set by upload.single("document"))
    if (req.file) {
      const doc = {
        url: `/uploads/supplierDoc/${req.file.filename}`, // this must match your static path
        filename: req.file.filename,
        mimetype: req.file.mimetype,
        size: req.file.size,
        originalname: req.file.originalname,
      };
      set.document = doc;
      set.document_url = doc.url; // keep convenience URL too
    }

    // Save Supplier fields
    await Supplier.updateOne({ _id: supplierId }, { $set: set }, { session });

    // If items were provided, validate + replace set
    if (items) {
      // Validate materials exist
      const matIds = [...new Set(items.map((i) => String(i.material)))];
      if (matIds.length) {
        const mats = await RawMaterial.find({ _id: { $in: matIds } })
          .select("_id name category")
          .lean()
          .session(session);

        if (mats.length !== matIds.length) {
          return fail(400, "One or more provided material IDs are invalid");
        }

        // Ensure categories match chosen supply_category
        const sc = (set.supply_category || supplier.supply_category || "").trim();
        if (sc) {
          const mismatched = mats.filter((m) => (m.category || "").trim() !== sc);
          if (mismatched.length) {
            return fail(400, "Selected raw items must match the supplier's supply_category", {
              details: mismatched.map((m) => ({ id: m._id, name: m.name, category: m.category })),
            });
          }
        }
      }

      // Upsert provided items
      const ops = items.map((i) => ({
        updateOne: {
          filter: { supplier: supplierId, material: i.material },
          update: {
            $setOnInsert: { supplier: supplierId, material: i.material },
            $set: {
              price: i.price ?? undefined,
              leadTimeDays: i.leadTimeDays ?? undefined,
              minOrderQty: i.minOrderQty ?? undefined,
              active: true,
            },
          },
          upsert: true,
        },
      }));
      if (ops.length) await SupplierMaterial.bulkWrite(ops, { session });

      // Remove links that are no longer present (replace semantics)
      await SupplierMaterial.deleteMany({
        supplier: supplierId,
        material: { $nin: matIds },
      }).session(session);
    }

    await session.commitTransaction();
    session.endSession();

    // Return updated view incl. items
    const updated = await Supplier.findById(supplierId)
      .populate("person_id", "usermail status")
      .lean();
    const updatedItems = await SupplierMaterial.find({ supplier: supplierId })
      .populate("material", "name category description")
      .lean();

    return res.json({ message: "Supplier updated", data: { ...updated, items: updatedItems } });
  } catch (err) {
    try { await session.abortTransaction(); } catch {}
    session.endSession();
    return res.status(500).json({ message: err.message });
  }
};
exports.deleteSupplier = async (req, res) => {
  try {
    const existing = await Supplier.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ message: "Supplier not found" });

    await Supplier.deleteOne({ _id: req.params.id });

    const pid = existing.person_id;
    const hasOther =
      (await Admin.exists({ person_id: pid })) ||
      (await Worker.exists({ person_id: pid })) ||
      (await Customer.exists({ person_id: pid }));
    if (!hasOther) {
      await Person.updateOne({ _id: pid }, { $set: { status: "disabled", disabledAt: new Date() } });
    }

    res.json({ message: "Supplier deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Get single customer profile by person_id
exports.getCustomerByPerson = async (req, res) => {
  try {
    const item = await Customer.findOne({ person_id: req.params.personId })
      .populate("person_id", "usermail status")
      .lean();
    if (!item) return res.status(404).json({ message: "Customer not found" });
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Update customer profile by person_id
exports.updateCustomerByPerson = async (req, res) => {
  try {
    const allowed = ["first_name", "last_name", "phone_number"];
    const payload = {};
    for (const k of allowed) if (k in req.body) payload[k] = req.body[k];

    const updated = await Customer.findOneAndUpdate(
      { person_id: req.params.personId },
      { $set: payload },
      { new: true, runValidators: true }
    )
      .populate("person_id", "usermail status")
      .lean();

    if (!updated) return res.status(404).json({ message: "Customer not found" });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ===== WORKER (by person) =====
exports.getWorkerByPerson = async (req, res) => {
  try {
    const item = await Worker.findOne({ person_id: req.params.personId })
      .populate("person_id", "usermail status")
      .lean();
    if (!item) return res.status(404).json({ message: "Worker not found" });
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Workers may edit only name & phone_number (per your requirement)
exports.updateWorkerByPerson = async (req, res) => {
  try {
    const allowed = ["name", "phone_number"];
    const payload = {};
    for (const k of allowed) if (k in req.body) payload[k] = req.body[k];

    const updated = await Worker.findOneAndUpdate(
      { person_id: req.params.personId },
      { $set: payload },
      { new: true, runValidators: true }
    ).populate("person_id", "usermail status").lean();

    if (!updated) return res.status(404).json({ message: "Worker not found" });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ===== SUPPLIER (by person) =====
exports.getSupplierByPerson = async (req, res) => {
  try {
    const sup = await Supplier.findOne({ person_id: req.params.personId })
      .populate("person_id", "usermail status")
      .lean();

    if (!sup) return res.status(404).json({ message: "Supplier not found" });

    // also include the materials this supplier supplies
    const items = await SupplierMaterial.find({ supplier: sup._id, active: true })
      .populate("material", "_id materialId name category uom")
      .lean();

    return res.json({ ...sup, items });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

// Suppliers may edit only name & phone_number
exports.updateSupplierByPerson = async (req, res) => {
  try {
    const allowed = ["name", "phone_number", "supply_category"];
    const payload = {};
    for (const k of allowed) if (k in req.body) payload[k] = req.body[k];

    const updated = await Supplier.findOneAndUpdate(
      { person_id: req.params.personId },
      { $set: payload },
      { new: true, runValidators: true }
    ).populate("person_id", "usermail status").lean();

    if (!updated) return res.status(404).json({ message: "Supplier not found" });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ===== ADMIN (by person) =====
exports.getAdminByPerson = async (req, res) => {
  try {
    const item = await Admin.findOne({ person_id: req.params.personId })
      .populate("person_id", "usermail status")
      .lean();
    if (!item) return res.status(404).json({ message: "Admin not found" });
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Admins may edit only name & phone_number (role stays unchanged via this UI)
exports.updateAdminByPerson = async (req, res) => {
  try {
    const allowed = ["name", "phone_number"];
    const payload = {};
    for (const k of allowed) if (k in req.body) payload[k] = req.body[k];

    const updated = await Admin.findOneAndUpdate(
      { person_id: req.params.personId },
      { $set: payload },
      { new: true, runValidators: true }
    ).populate("person_id", "usermail status").lean();

    if (!updated) return res.status(404).json({ message: "Admin not found" });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.listSupplierMaterials = async (req, res) => {

  try {
    const { supplierId } = req.params;
    const links = await SupplierMaterial.find({ supplier: supplierId, active: true })
      .populate("material", "_id materialId name category uom")
      .lean();
    res.json({ items: links });
  } catch (err) { res.status(500).json({ message: err.message }); }
};