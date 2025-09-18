// Backend/Routes/RawMaterialRoutes.js
const express = require("express");
const router = express.Router();

const RawMaterialController = require("../Controllers/RawMaterialController");
const auth = require("../middleware/auth");

// helpful while debugging
// console.log("createRawMaterial typeof:", typeof RawMaterialController.createRawMaterial);

// ---- list endpoints first / specific BEFORE /:id ----
router.get("/paper-board/list", RawMaterialController.listPaperBoardNames);

// CRUD (protected)
router.post("/", auth, RawMaterialController.createRawMaterial);
router.get("/",  auth, RawMaterialController.listRawMaterials);
router.get("/:id", auth, RawMaterialController.getRawMaterial);
router.put("/:id", auth, RawMaterialController.updateRawMaterial);
router.delete("/:id", auth, RawMaterialController.deleteRawMaterial);

module.exports = router;
