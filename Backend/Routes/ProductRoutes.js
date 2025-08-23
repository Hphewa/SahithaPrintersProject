// Backend/Routes/ProductRoutes.js
const router = require("express").Router();
const path = require("path");
const fs = require("fs");
const multer = require("multer");

const {
  createProduct,
  getProduct,
  getAllProducts,
  updateProduct,
  deleteProduct,
  listForCustomer,
  getOneForCustomer,
} = require("../Controllers/ProductController");

const ProductImage = require("../Model/ProductImage");

/* -------- Customer-style lists (public while testing) -------- */
router.get("/customer", listForCustomer);
router.get("/customer/:id", getOneForCustomer);

/* -------------------- CRUD (public) -------------------------- */
router.post("/", createProduct);
router.get("/", getAllProducts);
router.get("/:id", getProduct);
router.put("/:id", updateProduct);
router.delete("/:id", deleteProduct);

/* -------------------- Image uploads -------------------------- */
/** Ensure uploads/products folder exists */
const UPLOAD_DIR = path.join(__dirname, "..", "uploads", "products");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/** Multer storage + guards */
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const base = path
      .basename(file.originalname, ext)
      .replace(/\s+/g, "-")
      .toLowerCase();
    cb(null, `${Date.now()}-${base}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  if (/^image\/(png|jpe?g|webp|gif)$/i.test(file.mimetype)) return cb(null, true);
  cb(new Error("Only image files are allowed (png/jpg/jpeg/webp/gif)"));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit; adjust if needed
});

/**
 * Upload one image for a product.
 * Form field name: "image"
 * Optional text field: "alt"
 * Returns the created ProductImage.
 */
router.post("/:id/images", upload.single("image"), async (req, res) => {
  try {
    const productId = req.params.id;
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    // URL that the frontend can load (served by app.js: /uploads/*)
    const url = `/uploads/products/${req.file.filename}`;
    const alt = req.body.alt || "";

    const imageDoc = await ProductImage.create({ product: productId, url, alt });
    return res.status(201).json({ message: "Image uploaded", image: imageDoc });
  } catch (e) {
    console.error(e);
    return res.status(400).json({ message: e.message });
  }
});

module.exports = router;
