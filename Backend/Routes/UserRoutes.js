// Routes/UserRoutes.js
const express = require("express");
const router = express.Router();
const U = require("../Controllers/UserControllers");
const upload = require("../middleware/upload");

// === NEW: multer disk storage (same as in AuthRoutes) ===
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const storage = multer.diskStorage({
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
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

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
// <<< CHANGED: accept optional new profile image
router.put("/workers/:id", upload.single("profile_image"), U.updateWorker);
router.put("/admins/:id", U.updateAdmin);
router.put("/suppliers/:id", upload.single("document"), U.updateSupplier);

// ===== DELETE =====
router.delete("/persons/:personId", U.softDeletePerson); // soft delete
router.delete("/customers/:id", U.deleteCustomer);
router.delete("/workers/:id", U.deleteWorker);
router.delete("/admins/:id", U.deleteAdmin);
router.delete("/suppliers/:id", U.deleteSupplier);

// By-person helpers for Customer profile
router.get("/customers/by-person/:personId", U.getCustomerByPerson);
router.put("/customers/by-person/:personId", U.updateCustomerByPerson);

// profile by logged-in person's id
router.get("/workers/by-person/:personId", U.getWorkerByPerson);
router.put("/workers/by-person/:personId", U.updateWorkerByPerson);

router.get("/suppliers/by-person/:personId", U.getSupplierByPerson);
router.put("/suppliers/by-person/:personId", U.updateSupplierByPerson);

router.get("/admins/by-person/:personId", U.getAdminByPerson);
router.put("/admins/by-person/:personId", U.updateAdminByPerson);


module.exports = router;
