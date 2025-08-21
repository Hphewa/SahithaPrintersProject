const mongoose = require("mongoose");
const Product = require("../Model/Product");
const ProductPaper = require("../Model/ProductPaper");
const ProductSize  = require("../Model/ProductSize");
const ProductImage = require("../Model/ProductImage");

exports.createProduct = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const {
      productName, artworkCost, machineCost, plateCost,additionalCost,
      startByQuantity, description = "",
      paperOptions = [],   // [{paperType, paperPrice}]
      sizes = [],          // ["3.5x2 in", ...]
      images = []          // [{url, alt?}]
    } = req.body;

    const product = await Product.create([{
      productName, artworkCost, machineCost, plateCost, startByQuantity, description
    }], { session }).then(d => d[0]);

    if (paperOptions.length) {
      await ProductPaper.insertMany(
        paperOptions.map(p => ({ product: product._id, paperType: p.paperType, paperPrice: p.paperPrice })),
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

exports.getProduct = async (req, res) => {
  try {
    const productId = req.params.id;
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: "Not found" });

    const [papers, sizes, images] = await Promise.all([
      ProductPaper.find({ product: productId }),
      ProductSize.find({ product: productId }),
      ProductImage.find({ product: productId })
    ]);

    res.json({ product, papers, sizes, images });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};


exports.getAllProducts = async (req, res) => {
  try {
    const page  = parseInt(req.query.page  || "1", 10);
    const limit = parseInt(req.query.limit || "20", 10);
    const skip  = (page - 1) * limit;

    const [items, total] = await Promise.all([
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

    res.json({
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      items
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


exports.updateProduct = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const productId = req.params.id;

    // 1) Ensure product exists (in the session)
    const product = await Product.findById(productId).session(session);
    if (!product) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Not found" });
    }

    // 2) Extract possible updates (all optional)
    const {
      productName, artworkCost, machineCost, plateCost, additionalCost,
      startByQuantity, description,
      paperOptions, // optional array to REPLACE existing papers; send [] to clear; omit to keep
      sizes,        // optional array to REPLACE existing sizes;  send [] to clear; omit to keep
      images        // optional array to REPLACE existing images; send [] to clear; omit to keep
    } = req.body;

    // 3) Update base fields only if present
    const baseUpdates = {};
    if (productName !== undefined)     baseUpdates.productName     = productName;
    if (artworkCost !== undefined)     baseUpdates.artworkCost     = artworkCost;
    if (machineCost !== undefined)     baseUpdates.machineCost     = machineCost;
    if (plateCost !== undefined)       baseUpdates.plateCost       = plateCost;
    if (additionalCost !== undefined)  baseUpdates.additionalCost  = additionalCost;
    if (startByQuantity !== undefined) baseUpdates.startByQuantity = startByQuantity;
    if (description !== undefined)     baseUpdates.description     = description;

    if (Object.keys(baseUpdates).length) {
      await Product.updateOne({ _id: productId }, { $set: baseUpdates }, { session });
    }

    // helper to replace child documents atomically
    const replaceChildren = async ({ Model, query, docs }) => {
      await Model.deleteMany(query).session(session);
      if (docs.length) {
        await Model.insertMany(docs, { session });
      }
    };

    // 4) Conditionally replace child arrays
    if (paperOptions !== undefined) {
      const docs = (paperOptions || []).map(p => ({
        product: productId,
        paperType: p.paperType,
        paperPrice: p.paperPrice
      }));
      await replaceChildren({
        Model: ProductPaper,
        query: { product: productId },
        docs
      });
    }

    if (sizes !== undefined) {
      const docs = (sizes || []).map(s => ({
        product: productId,
        size: s
      }));
      await replaceChildren({
        Model: ProductSize,
        query: { product: productId },
        docs
      });
    }

    if (images !== undefined) {
      const docs = (images || []).map(img => ({
        product: productId,
        url: img.url,
        alt: img.alt || ""
      }));
      await replaceChildren({
        Model: ProductImage,
        query: { product: productId },
        docs
      });
    }

    await session.commitTransaction();
    session.endSession();

    // 5) Return fresh snapshot
    const [updated, papers, sizeDocs, imageDocs] = await Promise.all([
      Product.findById(productId),
      ProductPaper.find({ product: productId }),
      ProductSize.find({ product: productId }),
      ProductImage.find({ product: productId })
    ]);

    res.json({
      message: "Product updated"
     
    });
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    console.error(err);
    res.status(400).json({ message: err.message });
  }
};
// DELETE /api/products/:id
exports.deleteProduct = async (req, res) => {
  const id = req.params.id;
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    // 1) Ensure the product exists (in-session read)
    const product = await Product.findById(id).session(session);
    if (!product) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Not found" });
    }

    // 2) Delete children first (so no orphans remain)
    const [papersDel, sizesDel, imagesDel] = await Promise.all([
      ProductPaper.deleteMany({ product: id }).session(session),
      ProductSize.deleteMany({ product: id }).session(session),
      ProductImage.deleteMany({ product: id }).session(session),
    ]);

    // 3) Delete the product itself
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
