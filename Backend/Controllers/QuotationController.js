// Backend/Controllers/QuotationController.js  (CommonJS)

const Quotation   = require("../Model/Quotation");
const Product     = require("../Model/Product");
const ProductPaper= require("../Model/ProductPaper");
const ProductSize = require("../Model/ProductSize");
const Customer    = require("../Model/Customer");

// at top
const path = require("path");
const fs = require("fs");

// POST /api/quotations
async function create(req, res) {
  try {
    const {
      customerId, productId, quantity,
      paperTypeId, sizeId, colorMode, sides, needDate, comments,
    } = req.body;

    if (!customerId || !productId || !quantity) {
      return res.status(400).json({ message: "customerId, productId and quantity are required." });
    }

    const [product, customer] = await Promise.all([
      Product.findById(productId).select("_id"),
      Customer.findById(customerId).select("_id"),
    ]);
    if (!product)  return res.status(404).json({ message: "Product not found." });
    if (!customer) return res.status(404).json({ message: "Customer not found." });

    if (paperTypeId) {
      const ok = await ProductPaper.exists({ _id: paperTypeId, product: productId });
      if (!ok) return res.status(400).json({ message: "Invalid paperTypeId for this product." });
    }
    if (sizeId) {
      const ok = await ProductSize.exists({ _id: sizeId, product: productId });
      if (!ok) return res.status(400).json({ message: "Invalid sizeId for this product." });
    }

    const designFileUrl = req.file ? `/uploads/designs/${req.file.filename}` : undefined;

    const row = await Quotation.create({
      customerId,
      productId,
      quantity: Number(quantity),
      paperTypeId: paperTypeId || undefined,
      sizeId: sizeId || undefined,
      colorMode,
      sides,
      needDate: needDate ? new Date(needDate) : undefined,
      comments,
      designFileUrl,
      status: "pending",
    });

    res.status(201).json({ message: "Quotation created", data: row });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

// GET /api/quotations  (?page=&limit=&status=)
async function getAll(req, res) {
  try {
    const page  = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 50);
    const { status } = req.query;

    const where = {};
    if (status) where.status = status;

    const rows = await Quotation.find(where)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("productId",  "productName")
      .populate("paperTypeId","paperType paperPrice")
      .populate("customerId", "first_name last_name name phone_number");

    res.json({ data: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

// GET /api/quotations/:id
async function getOne(req, res) {
  try {
    const q = await Quotation.findById(req.params.id)
      .populate("productId",  "productName artworkCost machineCost plateCost additionalCost description")
      .populate("paperTypeId","paperType paperPrice")
      .populate("sizeId",     "size")
      .populate("customerId", "first_name last_name name email phone_number");

    if (!q) return res.status(404).json({ message: "Not found" });
    res.json({ data: q });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

// GET /api/quotations/by-customer/:customerId
async function byCustomer(req, res) {
  try {
    const { customerId } = req.params;
    const rows = await Quotation.find({ customerId })
      .sort({ createdAt: -1 })
      .populate("productId",  "productName")
      .populate("paperTypeId","paperType paperPrice")
      .populate("sizeId",     "size");
    res.json({ data: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

// PUT /api/quotations/:id/price
async function setPrice(req, res) {
  try {
    const { id } = req.params;
    const { finalPrice, managerNote } = req.body;

    const q = await Quotation.findById(id);
    if (!q) return res.status(404).json({ message: "Quotation not found." });

    q.finalPrice = Number(finalPrice);
    q.managerNote = managerNote;
    q.status = "quoted";
    await q.save();

    res.json({ message: "Price set", data: q });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

// PUT /api/quotations/:id/status
async function updateStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const q = await Quotation.findById(id);
    if (!q) return res.status(404).json({ message: "Quotation not found." });

    q.status = status;
    await q.save();

    res.json({ message: "Status updated", data: q });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}


// PUT /api/quotations/:id   (customer edits)
async function updateCustomer(req, res) {
  try {
    const { id } = req.params;
    const q = await Quotation.findById(id);
    if (!q) return res.status(404).json({ message: "Quotation not found." });
    if (q.status !== "pending") {
      return res.status(400).json({ message: "Only pending quotations can be edited." });
    }

    // (optional) basic ownership guard if client sends their customerId
    const requesterCustomerId = req.body.customerId;
    if (requesterCustomerId && String(q.customerId) !== String(requesterCustomerId)) {
      return res.status(403).json({ message: "You cannot edit this quotation." });
    }

    const { quantity, colorMode, sides, needDate, comments, paperTypeId, sizeId } = req.body;

    if (quantity != null) q.quantity = Number(quantity);
    if (colorMode) q.colorMode = colorMode;
    if (sides) q.sides = sides;
    if (needDate != null) q.needDate = needDate ? new Date(needDate) : undefined;
    if (comments != null) q.comments = comments;
    if (paperTypeId) q.paperTypeId = paperTypeId;
    if (sizeId) q.sizeId = sizeId;

    // handle optional file replacement
    if (req.file) {
      const newUrl = `/uploads/designs/${req.file.filename}`;
      if (q.designFileUrl) {
        try {
          const oldFsPath = path.join(__dirname, "..", q.designFileUrl.replace(/^\//, ""));
          fs.unlinkSync(oldFsPath);
        } catch (_) {} // ignore if already missing
      }
      q.designFileUrl = newUrl;
    }

    await q.save();
    await q.populate([
      { path: "productId", select: "productName" },
      { path: "paperTypeId", select: "paperType paperPrice" },
      { path: "sizeId", select: "size" },
    ]);

    res.json({ message: "Quotation updated", data: q });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

// DELETE /api/quotations/:id
async function remove(req, res) {
  try {
    const out = await Quotation.deleteOne({ _id: req.params.id });
    res.json({ message: "Deleted", deleted: out.deletedCount || 0 });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

module.exports = {
  create,
  getAll,
  getOne,
  byCustomer,
  setPrice,
  updateStatus,
  remove,
   updateCustomer,
};
