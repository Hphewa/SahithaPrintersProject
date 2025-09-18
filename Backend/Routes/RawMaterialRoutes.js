const express = require("express");
const router = express.Router();

const RawMaterialController = require("../Controllers/RawMaterialController");
const auth = require("../middleware/auth");

console.log("createRawMaterial typeof:", typeof RawMaterialController.createRawMaterial);

// ✅ protect with auth
router.post("/", auth, RawMaterialController.createRawMaterial);
router.get("/",  auth, RawMaterialController.listRawMaterials);
router.get("/:id", auth, RawMaterialController.getRawMaterial);
router.put("/:id", auth, RawMaterialController.updateRawMaterial);
router.delete("/:id", auth, RawMaterialController.deleteRawMaterial);
router.get("/paper-board/list", RawMaterialController.listPaperBoardNames);

module.exports = router;
