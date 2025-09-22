// Backend/Controllers/QuotationController.js

const Quotation    = require("../Model/Quotation");
const Product      = require("../Model/Product");
const ProductPaper = require("../Model/ProductPaper");
const ProductSize  = require("../Model/ProductSize");
const Customer     = require("../Model/Customer");

const path = require("path");
const fs   = require("fs");

/* ---------------- helpers: token → customerId ---------------- */
function isCustomer(req) {
  const role = req.user?.role;
  const roles = req.user?.roles || [];
  return role === "customer" || roles.includes("customer");
}

async function customerIdFromToken(req) {
  const personId = req.user?._id;
  if (!personId) return null;
  const c = await Customer.findOne({ person_id: personId }).select("_id").lean();
  return c?._id || null;
}

/* ---------------- POST /api/quotations ---------------- */
async function create(req, res) {
  try {
    let {
      customerId, productId, quantity,
      paperTypeId, sizeId, colorMode, sides, needDate, comments,
    } = req.body;

    // If caller is a customer, override customerId from token (ignore body)
    if (isCustomer(req)) {
      const tokCid = await customerIdFromToken(req);
      if (!tokCid) return res.status(403).json({ message: "No customer profile for this account." });
      customerId = tokCid;
    }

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

const clean = (v) => (v === "" || v === null ? undefined : v);

const row = await Quotation.create({
  customerId,
  productId,
  quantity: Number(quantity),
  paperTypeId: clean(paperTypeId),
  sizeId:     clean(sizeId),
  colorMode:  clean(colorMode),   // ← now omitted if not chosen
  sides:      clean(sides),       // ← now omitted if not chosen
  needDate:   needDate ? new Date(needDate) : undefined,
  comments:   clean(comments),
  designFileUrl,
  status: "pending",
});


    res.status(201).json({ message: "Quotation created", data: row });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

/* ---------------- GET /api/quotations ---------------- */
async function getAll(req, res) {
  try {
    const page  = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 50);
    const { status } = req.query;

    const where = {};
    if (status) where.status = status;

    // Customers can only see their own
    if (isCustomer(req)) {
      const tokCid = await customerIdFromToken(req);
      if (!tokCid) return res.status(403).json({ message: "No customer profile for this account." });
      where.customerId = tokCid;
    }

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

/* ---------------- GET /api/quotations/:id ---------------- */
async function getOne(req, res) {
  try {
    const q = await Quotation.findById(req.params.id)
      .populate("productId",  "productName artworkCost machineCost plateCost additionalCost description")
      .populate("paperTypeId","paperType paperPrice")
      .populate("sizeId",     "size")
      .populate("customerId", "first_name last_name name email phone_number");

    if (!q) return res.status(404).json({ message: "Not found" });

    // Ownership guard for customers
    if (isCustomer(req)) {
      const tokCid = await customerIdFromToken(req);
      if (!tokCid || String(q.customerId?._id || q.customerId) !== String(tokCid)) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }

    res.json({ data: q });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

/* ---------------- GET /api/quotations/by-customer/:customerId ---------------- */
async function byCustomer(req, res) {
  try {
    let { customerId } = req.params;

    // If caller is a customer, ignore the path param and force to own id
    if (isCustomer(req)) {
      const tokCid = await customerIdFromToken(req);
      if (!tokCid) return res.status(403).json({ message: "No customer profile for this account." });
      customerId = tokCid;
    }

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

/* ---------------- PUT /api/quotations/:id/price ---------------- */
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

/* ---------------- PUT /api/quotations/:id/status ---------------- */
async function updateStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const q = await Quotation.findById(id);
    if (!q) return res.status(404).json({ message: "Quotation not found." });

    // (Managers/owner control this; customers cannot flip here)
    q.status = status;

    

    await q.save();

    res.json({ message: "Status updated", data: q });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

/* ---------------- PUT /api/quotations/:id  (customer edits) ---------------- */
async function updateCustomer(req, res) {
  try {
    const { id } = req.params;
    const q = await Quotation.findById(id);
    if (!q) return res.status(404).json({ message: "Quotation not found." });
    if (q.status !== "pending") {
      return res.status(400).json({ message: "Only pending quotations can be edited." });
    }

    // Strong ownership check for customers
    if (isCustomer(req)) {
      const tokCid = await customerIdFromToken(req);
      if (!tokCid || String(q.customerId) !== String(tokCid)) {
        return res.status(403).json({ message: "You cannot edit this quotation." });
      }
    }

    const { quantity, colorMode, sides, needDate, comments, paperTypeId, sizeId } = req.body;

const clean = (v) => (v === "" || v === null ? undefined : v);

if (quantity !== undefined) q.quantity = Number(quantity);
if ("colorMode"  in req.body) q.colorMode  = clean(colorMode);
if ("sides"      in req.body) q.sides      = clean(sides);
if ("needDate"   in req.body) q.needDate   = needDate ? new Date(needDate) : undefined;
if ("comments"   in req.body) q.comments   = clean(comments);
if ("paperTypeId"in req.body) q.paperTypeId= clean(paperTypeId);
if ("sizeId"     in req.body) q.sizeId     = clean(sizeId);

    // optional file replacement
    if (req.file) {
      const newUrl = `/uploads/designs/${req.file.filename}`;
      if (q.designFileUrl) {
        try {
          const oldFsPath = path.join(__dirname, "..", q.designFileUrl.replace(/^\//, ""));
          fs.unlinkSync(oldFsPath);
        } catch (_) {}
      }
      q.designFileUrl = newUrl;
    }

    await q.save();
    await q.populate([
      { path: "productId",  select: "productName" },
      { path: "paperTypeId",select: "paperType paperPrice" },
      { path: "sizeId",     select: "size" },
    ]);

    res.json({ message: "Quotation updated", data: q });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

/* ---------------- DELETE /api/quotations/:id ---------------- */
async function remove(req, res) {
  try {
    const q = await Quotation.findById(req.params.id).lean();
    if (!q) return res.status(404).json({ message: "Quotation not found" });

    // customers can only delete their own quotation
    if (isCustomer(req)) {
      const tokCid = await customerIdFromToken(req);
      if (!tokCid || String(q.customerId) !== String(tokCid)) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }

    const out = await Quotation.deleteOne({ _id: req.params.id });
    res.json({ message: "Deleted", deleted: out.deletedCount || 0 });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

// Backend/Controllers/QuotationController.js
async function updateByManager(req, res) {
  try {
    const { id } = req.params;
    const {
      finalPrice,
      managerNote,
      status,          // "pending" | "accepted" | "rejected"

      paperTypeId,     // may be "", null, or valid id
      sizeId,          // may be "", null, or valid id
      colorMode,       // "OneColor" | "TwoColor" | "FourColor" | ""
      sides,           // "single" | "double" | ""

      paperSheets,     // number >= 0
      extraCost,       // number >= 0
    } = req.body;

    const q = await Quotation.findById(id);
    if (!q) return res.status(404).json({ message: "Quotation not found." });

    // 1) Only PENDING can be modified by manager (final & read-only afterwards)
    if (q.status !== "pending") {
      return res.status(400).json({
        message:
          q.status === "accepted"
            ? "This quotation has been ACCEPTED and cannot be modified or re-opened."
            : "This quotation has been REJECTED and cannot be modified or re-opened.",
      });
    }

    const clean = (v) => (v === "" || v === null ? undefined : v);
    const num   = (v) =>
      v === "" || v === null || v === undefined ? undefined : Number(v);

    const pid = q.productId;

    // 2) APPLY manager-provided option fields BEFORE validating
    // paperTypeId
    if ("paperTypeId" in req.body) {
      const val = clean(paperTypeId);
      if (val) {
        const ok = await ProductPaper.exists({ _id: val, product: pid });
        if (!ok)
          return res
            .status(400)
            .json({ message: "Invalid paper type for this product." });
        q.paperTypeId = val;
      } else {
        q.paperTypeId = undefined;
      }
    }

    // sizeId
    if ("sizeId" in req.body) {
      const val = clean(sizeId);
      if (val) {
        const ok = await ProductSize.exists({ _id: val, product: pid });
        if (!ok)
          return res
            .status(400)
            .json({ message: "Invalid size for this product." });
        q.sizeId = val;
      } else {
        q.sizeId = undefined;
      }
    }

    // colorMode
    if ("colorMode" in req.body) {
      const val = clean(colorMode);
      if (val) {
        const allowed = ["OneColor", "TwoColor", "FourColor"];
        if (!allowed.includes(val))
          return res.status(400).json({ message: "Invalid color mode." });
        q.colorMode = val;
      } else {
        q.colorMode = undefined;
      }
    }

    // sides
    if ("sides" in req.body) {
      const val = clean(sides);
      if (val) {
        const allowed = ["single", "double"];
        if (!allowed.includes(val))
          return res.status(400).json({ message: "Invalid sides value." });
        q.sides = val;
      } else {
        q.sides = undefined;
      }
    }

    // pricing inputs
    if (paperSheets !== undefined) {
      const n = num(paperSheets);
      if (!Number.isFinite(n) || n < 0)
        return res.status(400).json({ message: "paperSheets must be ≥ 0." });
      q.paperSheets = n;
    }
    if (extraCost !== undefined) {
      const n = num(extraCost);
      if (!Number.isFinite(n) || n < 0)
        return res.status(400).json({ message: "extraCost must be ≥ 0." });
      q.extraCost = n;
    }

    // finalPrice / note
    if (finalPrice !== undefined) {
      const f = Number(finalPrice);
      if (!Number.isFinite(f) || f < 0)
        return res.status(400).json({ message: "finalPrice must be ≥ 0." });
      q.finalPrice = f;
    }
    if (managerNote !== undefined) q.managerNote = managerNote;

    // 3) VALIDATE required fields when pricing or accepting
    const needsPaper = (await ProductPaper.countDocuments({ product: pid })) > 0;
    const needsSize  = (await ProductSize.countDocuments({ product: pid })) > 0;

    const pricingOrAccept =
      finalPrice !== undefined || status === "accepted";

    if (pricingOrAccept && needsPaper && !q.paperTypeId)
      return res.status(400).json({ message: "Please select a paper type." });

    if (pricingOrAccept && needsSize && !q.sizeId)
      return res.status(400).json({ message: "Please select a size." });

    if (pricingOrAccept && !q.colorMode)
      return res.status(400).json({ message: "Please select a color mode." });

    if (pricingOrAccept && !q.sides)
      return res
        .status(400)
        .json({ message: "Please select sides (single/double)." });

    if (pricingOrAccept && (!Number.isFinite(q.paperSheets) || q.paperSheets <= 0))
      return res.status(400).json({ message: "Enter paper sheets (> 0)." });

    // 4) status transitions + note rule for rejection
    if (status !== undefined) {
      const allowed = ["pending", "accepted", "rejected"];
      if (!allowed.includes(status))
        return res.status(400).json({ message: "Invalid status." });

      if (status === "rejected") {
        const note = (q.managerNote || "").trim();
        if (!note)
          return res
            .status(400)
            .json({ message: "Manager note is required to reject." });
      }

      q.status = status;
    }

    await q.save();
    await q.populate([
      {
        path: "productId",
        select: "productName artworkCost machineCost plateCost additionalCost",
      },
      { path: "paperTypeId", select: "paperType paperPrice" },
      { path: "sizeId", select: "size" },
      {
        path: "customerId",
        select: "first_name last_name name email phone_number",
      },
    ]);

    res.json({ message: "Updated", data: q });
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
  updateByManager,       // <— add this line
};
