// Controllers/UserControllers.js
const Person = require("../Model/Person");
const Customer = require("../Model/Customer");
const Worker = require("../Model/Worker");
const Admin = require("../Model/Admin");
const Supplier = require("../Model/Supplier");
const { getRoles } = require("./roleProbe");

const fs = require("fs");
const path = require("path");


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

    // <<< CHANGED: avoid sending raw image bytes in list for performance >>>
    const [rows, total] = await Promise.all([
      Worker.find(filter)
        .select("-profile_image.data") // drop heavy buffer from list
        .populate("person_id", "usermail status")
        .sort(sort).skip(skip).limit(limit).lean(),
      Worker.countDocuments(filter),
    ]);

    // add a convenience flag for frontend
    const items = rows.map(w => ({
      ...w,
      has_profile_image: !!(w.profile_image && w.profile_image.contentType),
    }));

    return okList(res, { items, total, page, limit });
  } catch (err) {
    return handleMongooseError(res, err);
  }
};


exports.getWorker = async (req, res) => {
  try {
    // <<< CHANGED: also avoid sending heavy buffer by default >>>
    const item = await Worker.findById(req.params.id)
      .select("-profile_image.data")
      .populate("person_id", "usermail status")
      .lean();

    if (!item) return res.status(404).json({ message: "Worker not found" });

    item.has_profile_image = !!(item.profile_image && item.profile_image.contentType);
    return res.json(item);
  } catch (err) {
    return handleMongooseError(res, err);
  }
};



// === NEW: stream the raw photo so <img src="/api/users/workers/:id/photo"> works ===
exports.getWorkerPhoto = async (req, res) => {
  try {
    const w = await Worker.findById(req.params.id).select("profile_image").lean();
    if (!w || !w.profile_image || !w.profile_image.data) {
      return res.status(404).json({ message: "Photo not found" });
    }
    res.set("Content-Type", w.profile_image.contentType || "application/octet-stream");
    return res.send(w.profile_image.data);
  } catch (err) {
    return res.status(500).json({ message: err.message });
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
    const item = await Supplier.findById(req.params.id)
      .populate("person_id", "usermail status")
      .lean();
    if (!item) return res.status(404).json({ message: "Supplier not found" });
    return res.json(item);
  } catch (err) {
    return handleMongooseError(res, err);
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

// ============ UPDATE / DELETE ============

// === UPDATE WORKER ===
exports.updateWorker = async (req, res) => {
  try {
    const allowed = ["name", "worker_role", "phone_number", "address", "nic", "image_url", "task_count"];
    const payload = {};
    for (const k of allowed) if (k in req.body) {
      payload[k] = k === "task_count" ? Number(req.body[k]) : req.body[k];
    }

    // If a new file is uploaded, prepare new path
    if (req.file && req.file.filename) {
      payload.profile_image_path = `/uploads/workers/${req.file.filename}`;
    }

    // Get the old doc to be able to delete old file if we replaced it
    const oldDoc = await Worker.findById(req.params.id).lean();
    if (!oldDoc) return res.status(404).json({ message: "Worker not found" });

    const updated = await Worker.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    )
      .populate("person_id", "usermail status")
      .lean();

    // === OPTIONAL: delete old image file if replaced ===
    if (payload.profile_image_path && oldDoc.profile_image_path && oldDoc.profile_image_path !== payload.profile_image_path) {
      const abs = path.join(__dirname, "..", oldDoc.profile_image_path.replace(/^\//, "")); // strip leading slash
      fs.promises.unlink(abs).catch(() => {}); // ignore errors if file missing
    }

    res.json(updated);
  } catch (err) {
    handleMongooseError(res, err);
  }
};

// === DELETE WORKER ===
exports.deleteWorker = async (req, res) => {
  try {
    const existing = await Worker.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ message: "Worker not found" });

    // delete the worker doc
    await Worker.deleteOne({ _id: req.params.id });

    // OPTIONAL: delete the image file from disk
    if (existing.profile_image_path) {
      const abs = path.join(__dirname, "..", existing.profile_image_path.replace(/^\//, ""));
      fs.promises.unlink(abs).catch(() => {}); // ignore if not found
    }

    // Disable Person if no other roles exist (your logic unchanged)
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
  try {
    const allowed = ["name", "company_name", "phone_number", "address"];
    const payload = {};
    for (const k of allowed) if (k in req.body) payload[k] = req.body[k];

    const updated = await Supplier.findByIdAndUpdate(
      req.params.id,
      { $set: payload },
      { new: true, runValidators: true }
    ).populate("person_id", "usermail status").lean();

    if (!updated) return res.status(404).json({ message: "Supplier not found" });
    res.json(updated);
  } catch (err) {
    handleMongooseError(res, err);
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
    const item = await Supplier.findOne({ person_id: req.params.personId })
      .populate("person_id", "usermail status")
      .lean();
    if (!item) return res.status(404).json({ message: "Supplier not found" });
    res.json(item);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Suppliers may edit only name & phone_number
exports.updateSupplierByPerson = async (req, res) => {
  try {
    const allowed = ["name", "phone_number"];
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
