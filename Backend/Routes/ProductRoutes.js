// Backend/Routes/ProductRoutes.js (NO AUTH)

const router = require("express").Router();
const {
  createProduct,
  getProduct,
  getAllProducts,
  updateProduct,
  deleteProduct,
  listForCustomer,
  getOneForCustomer,
} = require("../Controllers/ProductController");

/* -------- Customer-style lists (public while testing) -------- */
// put these BEFORE '/:id' so they don't collide
router.get("/customer", listForCustomer);
router.get("/customer/:id", getOneForCustomer);

/* -------------------- CRUD (public) -------------------------- */
router.post("/", createProduct);
router.get("/", getAllProducts);
router.get("/:id", getProduct);
router.put("/:id", updateProduct);
router.delete("/:id", deleteProduct);

module.exports = router;
