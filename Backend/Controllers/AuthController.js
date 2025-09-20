// Backend/Controllers/AuthController.js
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const Person = require("../Model/Person");
const Customer = require("../Model/Customer");
const Worker = require("../Model/Worker");
const Admin = require("../Model/Admin");
const Supplier = require("../Model/Supplier");
const RawMaterial = require("../Model/RawMaterial");
const SupplierMaterial = require("../Model/SupplierMaterial");
const { getRoles } = require("./roleProbe");

// ------- helpers -------
function toPublicUser(person, roles, primary) {
  return {
    person_id: person._id,
    email: person.usermail,
    roles,
    primary,
    status: person.status,
  };
}

function signAuthToken(personId, { roles, primary }) {
  return jwt.sign(
    { _id: personId.toString(), roles, role: primary },
    process.env.JWT_SECRET || "dev_secret",
    { expiresIn: process.env.JWT_EXPIRES || "7d" }
  );
}

// ======================= AUTH CONTROLLERS =======================

// -------- Customers self-register --------
exports.registerCustomer = async (req, res) => {
  try {
    const { email, password, first_name, last_name, phone_number } = req.body || {};
    if (!email || !password || !first_name || !last_name) {
      return res.status(400).json({
        status: "error",
        message: "email, password, first_name, last_name are required",
      });
    }

    const existing = await Person.findOne({ usermail: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ status: "error", message: "Email already in use" });
    }

    const password_hash = await bcrypt.hash(password, 12);
    const person = await Person.create({
      usermail: email.toLowerCase(),
      password_hash,
      status: "active",
    });

    await Customer.create({ person_id: person._id, first_name, last_name, phone_number });

    const { roles, primary } = await getRoles(person._id);
    return res
      .status(201)
      .json({ status: "ok", message: "Customer registered", user: toPublicUser(person, roles, primary) });
  } catch (err) {
    return res.status(500).json({ status: "error", message: err.message });
  }
};

// -------- Workers --------
exports.registerWorker = async (req, res) => {
  try {
    const {
      email, password, name, worker_role, phone_number, address, nic,
      image_url,        // optional (legacy)
      task_count        // optional
    } = req.body || {};

    if (!email || !password || !name || !worker_role) {
      return res.status(400).json({ message: "email, password, name, worker_role are required" });
    }

    const existing = await Person.findOne({ usermail: email.toLowerCase() });
    if (existing) return res.status(409).json({ message: "Email already in use" });

    const password_hash = await bcrypt.hash(password, 12);
    const person = await Person.create({
      usermail: email.toLowerCase(),
      password_hash,
      status: "active",
    });

    // If a file was uploaded (multer), store a public path
    let profile_image_path;
    if (req.file && req.file.filename) {
      profile_image_path = `/uploads/workers/${req.file.filename}`;
    }

    await Worker.create({
      person_id: person._id,
      name,
      worker_role,
      phone_number,
      address,
      nic,
      image_url,                           // still supported
      task_count: Number(task_count) || 0, // default 0
      profile_image_path,                  // new
    });

    const { roles, primary } = await getRoles(person._id);
    return res
      .status(201)
      .json({ status: "ok", message: "Worker registered", user: toPublicUser(person, roles, primary) });
  } catch (err) {
    return res.status(500).json({ status: "error", message: err.message });
  }
};

// -------- Admins --------
exports.registerAdmin = async (req, res) => {
  try {
    const { email, password, name, admin_role, phone_number } = req.body || {};

    if (!email || !password || !name || !admin_role) {
      return res.status(400).json({ message: "email, password, name, admin_role are required" });
    }

    const existing = await Person.findOne({ usermail: email.toLowerCase() });
    if (existing) return res.status(409).json({ message: "Email already in use" });

    const password_hash = await bcrypt.hash(password, 12);
    const person = await Person.create({
      usermail: email.toLowerCase(),
      password_hash,
      status: "active",
    });

    await Admin.create({ person_id: person._id, name, admin_role, phone_number });

    const { roles, primary } = await getRoles(person._id);
    return res
      .status(201)
      .json({ status: "ok", message: "Admin registered", user: toPublicUser(person, roles, primary) });
  } catch (err) {
    return res.status(500).json({ status: "error", message: err.message });
  }
};

// -------- Suppliers (with document upload) --------
exports.registerSupplier = async (req, res) => {
  const session = await mongoose.startSession();
  await session.startTransaction();

  const fail = async (code, message, extra = {}) => {
    try { await session.abortTransaction(); } catch {}
    session.endSession();
    return res.status(code).json({ message, ...extra });
  };

  try {
    // 1) Read and normalize inputs FIRST
    const {
      email,
      password,
      name,
      company_name,
      phone_number,
      address,
      nic,
      document_url,     // optional fallback when no file uploaded
      supply_category,
    } = req.body || {};

    // items may come as array (JSON) or string (multipart)
    let items = [];
    if (Array.isArray(req.body.items)) {
      items = req.body.items;
    } else if (typeof req.body.items === "string") {
      try { items = JSON.parse(req.body.items); } catch { items = []; }
    }

    // 2) Validate
    if (!email || !password || !name || !company_name) {
      return fail(400, "email, password, name, company_name are required");
    }
    if (!supply_category || !supply_category.trim()) {
      return fail(400, "supply_category is required");
    }
    if (!Array.isArray(items) || items.length === 0) {
      return fail(400, "Please select at least one raw item for this supplier (items[] required).");
    }

    // 3) Unique email
    const existing = await Person.findOne({ usermail: email.toLowerCase() }).session(session);
    if (existing) return fail(409, "Email already in use");

    // 4) Create Person
    const password_hash = await bcrypt.hash(password, 12);
    const [person] = await Person.create(
      [{
        usermail: email.toLowerCase(),
        password_hash,
        status: "active",
      }],
      { session }
    );

    // 5) Build document metadata if a file was uploaded (multer single('document'))
    let documentBlock;
    if (req.file) {
      documentBlock = {
        url: `/uploads/supplierDoc/${req.file.filename}`,
        filename: req.file.filename,
        mimetype: req.file.mimetype,
        size: req.file.size,
        originalname: req.file.originalname,
      };
    }

    // 6) Create Supplier
    const [supplier] = await Supplier.create(
      [{
        person_id: person._id,
        name,
        email: email.toLowerCase(),
        company_name,
        phone_number,
        address,
        nic,
        document_url: documentBlock ? documentBlock.url : (document_url || undefined),
        document: documentBlock,   // full metadata
        supply_category,
      }],
      { session }
    );

    // 7) Validate raw materials and category consistency
    const materialIds = [...new Set(items.map(i => String(i.material)))];
    const materials = await RawMaterial.find({ _id: { $in: materialIds } })
      .select("_id name category")
      .lean()
      .session(session);

    if (materials.length !== materialIds.length) {
      return fail(400, "One or more provided material IDs are invalid");
    }

    const mismatched = materials.filter(
      m => (m.category || "").trim() !== supply_category.trim()
    );
    if (mismatched.length) {
      return fail(400, "Selected raw items must match the supplier's supply_category", {
        details: mismatched.map(m => ({ id: m._id, name: m.name, category: m.category })),
      });
    }

    // 8) Upsert SupplierMaterial links
    const ops = items.map(i => ({
      updateOne: {
        filter: { supplier: supplier._id, material: i.material },
        update: {
          $setOnInsert: { supplier: supplier._id, material: i.material },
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

    if (ops.length) {
      await SupplierMaterial.bulkWrite(ops, { session });
    }

    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
      status: "ok",
      message: "Supplier registered",
      supplier: { id: supplier._id },
    });
  } catch (err) {
    try { await session.abortTransaction(); } catch {}
    session.endSession();
    return res.status(500).json({ status: "error", message: err.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: "email and password are required" });
    }

    const person = await Person.findOne({ usermail: email.toLowerCase() });
    if (!person) return res.status(401).json({ message: "Invalid credentials" });
    if (person.status !== "active") return res.status(403).json({ message: "Account disabled" });

    const ok = await bcrypt.compare(password, person.password_hash);
    if (!ok) return res.status(401).json({ message: "Invalid credentials" });

    // optional tracking
    await Person.updateOne(
      { _id: person._id },
      { $set: { lastLoginAt: new Date() }, $inc: { loginCount: 1 } }
    );

    const { roles, primary } = await getRoles(person._id);
    const token = signAuthToken(person._id, { roles, primary });

    return res.json({
      status: "ok",
      message: "Login successful",
      token,
      user: toPublicUser(person, roles, primary),
    });
  } catch (err) {
    return res.status(500).json({ status: "error", message: err.message });
  }
};

// -------- Change my password (self, any logged-in role) --------
exports.changeMyPassword = async (req, res) => {
  try {
    const personId = req.user?._id;
    const { currentPassword, newPassword } = req.body || {};
    if (!personId) return res.status(401).json({ message: "Unauthorized" });
   if (!currentPassword || !newPassword)
      return res.status(400).json({ message: "currentPassword and newPassword are required" });
    if (String(newPassword).length < 6)
      return res.status(400).json({ message: "New password must be at least 6 characters" });

    const person = await Person.findById(personId);
    if (!person) return res.status(404).json({ message: "Account not found" });

    const ok = await bcrypt.compare(currentPassword, person.password_hash || "");
    if (!ok) return res.status(401).json({ message: "Current password is incorrect" });

    const password_hash = await bcrypt.hash(String(newPassword), 12);
    await Person.updateOne({ _id: personId }, { $set: { password_hash } });
    res.json({ status: "ok", message: "Password updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};