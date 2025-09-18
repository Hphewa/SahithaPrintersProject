const mongoose = require("mongoose");
const Product = require("../Model/Product");
const ProductPaper = require("../Model/ProductPaper");
const ProductSize  = require("../Model/ProductSize");
const ProductImage = require("../Model/ProductImage");

/** Build absolute URL for any stored path like /uploads/products/xx.jpg */
function absUrl(req, raw) {
  if (!raw) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;
  const base = `${req.protocol}://${req.get("host")}`;
  return `${base}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

/**
 * ADMIN: Create product with child collections
 */
exports.createProduct = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const {
      productName, artworkCost, machineCost, plateCost, additionalCost = 0,
      qty, startByQuantity = 0, description = "",
      paperOptions = [],   // [{paperType, paperPrice}]
      sizes = [],          // ["3.5x2 in", ...]
      images = []          // [{url, alt?}]  (optional: for server-side seeding)
    } = req.body;

    const product = await Product.create([{
      productName, artworkCost, machineCost, plateCost, additionalCost,
      qty, startByQuantity, description
    }], { session }).then(d => d[0]);

    if (paperOptions.length) {
      await ProductPaper.insertMany(
        paperOptions.map(p => ({
          product: product._id,
          paperType: p.paperType,
          paperPrice: p.paperPrice
        })),
        { session }
      );
    }

    if (sizes.length) {
      await ProductSize.insertMany(
        sizes.map(s => ({ product: product._id, size: s })),
        { session }
      );
    }

    if (images.length) {
      await ProductImage.insertMany(
        images.map(img => ({ product: product._id, url: img.url, alt: img.alt || "" })),
        { session }
      );
    }

    await session.commitTransaction();
    session.endSession();
    res.status(201).json({ message: "Product created", productId: product._id });
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    console.error(err);
    res.status(400).json({ message: err.message });
  }
};

/**
 * ADMIN: Get single product with papers/sizes/images
 */
exports.getProduct = async (req, res) => {
  try {
    const productId = req.params.id;
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: "Not found" });

    const [papers, sizes, imagesRaw] = await Promise.all([
      ProductPaper.find({ product: productId }),
      ProductSize.find({ product: productId }),
      ProductImage.find({ product: productId })
    ]);

    // ✅ ensure absolute URLs
    const images = imagesRaw.map(im => ({
      ...im.toObject(),
      url: absUrl(req, im.url),
    }));

    res.json({ product, papers, sizes, images });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
};

/**
 * ADMIN: Paged list with children joined
 */
exports.getAllProducts = async (req, res) => {
  try {
    const page  = parseInt(req.query.page  || "1", 10);
    const limit = parseInt(req.query.limit || "20", 10);
    const skip  = (page - 1) * limit;

    const [itemsRaw, total] = await Promise.all([
      Product.aggregate([
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        { $lookup: { from: "productpapers", localField: "_id", foreignField: "product", as: "papers" } },
        { $lookup: { from: "productsizes",  localField: "_id", foreignField: "product", as: "sizes"  } },
        { $lookup: { from: "productimages", localField: "_id", foreignField: "product", as: "images" } }
      ]),
      Product.countDocuments()
    ]);

    // ✅ make image URLs absolute
    const items = itemsRaw.map(row => ({
      ...row,
      images: (row.images || []).map(im => ({
        ...im,
        url: absUrl(req, im.url),
      }))
    }));

    res.json({ page, limit, total, pages: Math.ceil(total / limit), items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
};

/**
 * ADMIN: Update product + replace children (when arrays provided)
 */
exports.updateProduct = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const productId = req.params.id;

    const product = await Product.findById(productId).session(session);
    if (!product) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Not found" });
    }

    const {
      productName, artworkCost, machineCost, plateCost, additionalCost,
      qty, startByQuantity, description,
      paperOptions, sizes, images
    } = req.body;

    const baseUpdates = {};
    if (productName !== undefined)     baseUpdates.productName     = productName;
    if (artworkCost !== undefined)     baseUpdates.artworkCost     = artworkCost;
    if (machineCost !== undefined)     baseUpdates.machineCost     = machineCost;
    if (plateCost !== undefined)       baseUpdates.plateCost       = plateCost;
    if (additionalCost !== undefined)  baseUpdates.additionalCost  = additionalCost;
    if (qty !== undefined)             baseUpdates.qty             = qty;
    if (startByQuantity !== undefined) baseUpdates.startByQuantity = startByQuantity;
    if (description !== undefined)     baseUpdates.description     = description;

    if (Object.keys(baseUpdates).length) {
      await Product.updateOne({ _id: productId }, { $set: baseUpdates }, { session });
    }

    const replaceChildren = async ({ Model, query, docs }) => {
      await Model.deleteMany(query).session(session);
      if (docs.length) await Model.insertMany(docs, { session });
    };

    if (paperOptions !== undefined) {
      const docs = (paperOptions || []).map(p => ({
        product: productId,
        paperType: p.paperType,
        paperPrice: p.paperPrice
      }));
      await replaceChildren({ Model: ProductPaper, query: { product: productId }, docs });
    }

    if (sizes !== undefined) {
      const docs = (sizes || []).map(s => ({ product: productId, size: s }));
      await replaceChildren({ Model: ProductSize, query: { product: productId }, docs });
    }

    if (images !== undefined) {
      const docs = (images || []).map(img => ({
        product: productId,
        url: img.url,        // assume already stored path; uploads endpoint sets it
        alt: img.alt || ""
      }));
      await replaceChildren({ Model: ProductImage, query: { product: productId }, docs });
    }

    await session.commitTransaction();
    session.endSession();
    res.json({ message: "Product updated" });
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    console.error(err);
    res.status(400).json({ message: err.message });
  }
};

/**
 * ADMIN: Delete product + children
 */
exports.deleteProduct = async (req, res) => {
  const id = req.params.id;
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const product = await Product.findById(id).session(session);
    if (!product) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Not found" });
    }

    const [papersDel, sizesDel, imagesDel] = await Promise.all([
      ProductPaper.deleteMany({ product: id }).session(session),
      ProductSize.deleteMany({ product: id }).session(session),
      ProductImage.deleteMany({ product: id }).session(session),
    ]);
    const productDel = await Product.deleteOne({ _id: id }).session(session);

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({
      message: "Product and related records deleted",
      deleted: {
        product: productDel.deletedCount || 0,
        papers: papersDel.deletedCount || 0,
        sizes: sizesDel.deletedCount || 0,
        images: imagesDel.deletedCount || 0,
      },
    });
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    console.error(err);
    return res.status(400).json({ message: err.message });
  }
};

/* ------------------------------------------------------------------ */
/* CUSTOMER-FACING (safe) endpoints                                   */
/* ------------------------------------------------------------------ */

/**
 * CUSTOMER: list minimal product data for cards
 * Returns: [{ _id, productName, description, imageUrl }]
 */
exports.listForCustomer = async (req, res) => {
  try {
    const products = await Product.find({})
      .select("productName description")
      .sort({ createdAt: -1 });

    const productIds = products.map(p => p._id);
    const images = await ProductImage
      .find({ product: { $in: productIds } })
      .select("product url")
      .sort({ createdAt: 1 });

    const firstImageByProduct = {};
    for (const img of images) {
      const key = String(img.product);
      if (!firstImageByProduct[key]) firstImageByProduct[key] = absUrl(req, img.url);
    }

    const rows = products.map(p => ({
      _id: p._id,
      productName: p.productName,
      description: p.description,
      imageUrl: firstImageByProduct[String(p._id)] || null,
    }));

    res.json({ data: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
};

/**
 * CUSTOMER: get minimal product detail (plus image list if you want to show a gallery)
 * Returns: { data: { _id, productName, description, images: [{url,alt}] } }
 */
exports.getOneForCustomer = async (req, res) => {
  try {
    const id = req.params.id;
    const product = await Product.findById(id).select("productName description");
    if (!product) return res.status(404).json({ message: "Not found" });

    const imagesRaw = await ProductImage.find({ product: id }).select("url alt").sort({ createdAt: 1 });
    const images = imagesRaw.map(im => ({ url: absUrl(req, im.url), alt: im.alt || "" }));

    res.json({
      data: {
        _id: product._id,
        productName: product.productName,
        description: product.description,
        images
      }
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
};
