// backend/Routes/UserRoutes.js
const express = require("express");
const router = express.Router();
const U = require("../Controllers/UserControllers");
const auth = require("../middleware/auth");
const requireRole = require("../middleware/requireRole");
const upload = require("../middleware/upload"); // shared multer (saves under /uploads/supplierDoc)


// === Worker-specific multer (save under /uploads/workers) ===
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const workerStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(__dirname, "..", "uploads", "workers");
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "");
    const name = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, name);
  },
});

// IMPORTANT: different variable name to avoid redeclaration
const workerUpload = multer({
  storage: workerStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

// ===== READ =====
router.get("/persons", U.listPersons);
router.get("/persons/:personId", U.getPerson);

router.get("/customers", U.listCustomers);
router.get("/customers/:id", U.getCustomer);

router.get("/workers", U.listWorkers);
router.get("/workers/:id", U.getWorker);

router.get("/admins", U.listAdmins);
router.get("/admins/:id", U.getAdmin);

router.get("/suppliers", U.listSuppliers);
router.get("/suppliers/:id", U.getSupplier);

// ===== UPDATE =====
router.put("/persons/:personId", U.updatePerson);
router.put("/customers/:id", U.updateCustomer);

// accept optional new profile image for worker
router.put("/workers/:id", workerUpload.single("profile_image"), U.updateWorker);

router.put("/admins/:id", U.updateAdmin);

// supplier update with optional new document (uses shared `upload`)
router.put("/suppliers/:id", upload.single("document"), U.updateSupplier);

// ===== DELETE =====
router.delete("/persons/:personId", U.softDeletePerson); // soft delete
router.delete("/customers/:id", U.deleteCustomer);
router.delete("/workers/:id", U.deleteWorker);
router.delete("/admins/:id", U.deleteAdmin);
router.delete("/suppliers/:id", U.deleteSupplier);

// ===== By-person helpers (secured) =====
// Customer profile (must be logged in as customer)
router.get("/customers/by-person/:personId", auth, requireRole("customer"), U.getCustomerByPerson);
router.put("/customers/by-person/:personId", auth, requireRole("customer"), U.updateCustomerByPerson);

// Worker profile (must be logged in as worker)
router.get("/workers/by-person/:personId", auth, requireRole("worker"), U.getWorkerByPerson);
router.put("/workers/by-person/:personId", auth, requireRole("worker"), U.updateWorkerByPerson);

// Supplier profile (must be logged in as supplier)
router.get("/suppliers/by-person/:personId", auth, requireRole("supplier"), U.getSupplierByPerson);
// ⬇️ now accepts an optional "document" file
router.put("/suppliers/by-person/:personId", auth, requireRole("supplier"), upload.single("document"), U.updateSupplierByPerson);

// Admin profile (must be logged in as admin)
router.get("/admins/by-person/:personId", auth, requireRole("admin"), U.getAdminByPerson);
router.put("/admins/by-person/:personId", auth, requireRole("admin"), U.updateAdminByPerson);

module.exports = router;
