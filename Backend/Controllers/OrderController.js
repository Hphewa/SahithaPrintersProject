const Order = require("../Model/Order");
const Quotation = require("../Model/Quotation");
const Customer = require("../Model/Customer");
const Product = require("../Model/Product");
const Task = require("../Model/Task");

/* ---------- helpers ---------- */
function assert(cond, msg = "Bad request") {
  if (!cond) {
    const e = new Error(msg);
    e.status = 400;
    throw e;
  }
}
const ALLOWED = {
  submitted: ["confirmed", "cancelled"],
  confirmed: ["designing", "cancelled"],
  designing: ["printing"], // removed "cancelled"
  printing: ["ready"], // removed "cancelled"
  ready: ["completed"], // removed "cancelled"
  completed: [],
  cancelled: [], // freeze (no reopen)
};

// Backend/Controllers/OrderController.js
function isOrderManager(req) {
  const role = req.user?.role;
  const roles = req.user?.roles || [];
  return role === "order_manager" || roles.includes("order_manager");
}

function isCustomer(req) {
  const role = req.user?.role;
  const roles = req.user?.roles || [];
  return role === "customer" || roles.includes("customer");
}
async function customerIdFromToken(req) {
  const personId = req.user?._id;
  if (!personId) return null;
  const c = await Customer.findOne({ person_id: personId })
    .select("_id")
    .lean();
  return c?._id || null;
}

/* ---------- POST /api/orders (customer places order) ---------- */
// multipart field name: 'advanceReceipt'
async function create(req, res) {
  try {
    const { quotationId, deliveryMode, deliveryAddress, advanceAmount } =
      req.body;

    assert(quotationId, "quotationId is required");
    assert(
      ["pickup", "delivery"].includes(deliveryMode),
      "Invalid deliveryMode"
    );
    if (deliveryMode === "delivery")
      assert(deliveryAddress, "deliveryAddress is required");

    const q = await Quotation.findById(quotationId)
      .populate("customerId", "_id")
      .populate("productId", "_id");
    assert(q, "Quotation not found");
    assert(q.status === "accepted", "Only accepted quotations can be ordered");
    assert(q.finalPrice != null, "Quotation does not have a final price");

    // Ownership: a customer can only order their own quotation
    if (isCustomer(req)) {
      const tokCid = await customerIdFromToken(req);
      if (
        !tokCid ||
        String(q.customerId?._id || q.customerId) !== String(tokCid)
      ) {
        return res
          .status(403)
          .json({ message: "You cannot place an order for this quotation." });
      }
    }

    // Allow re-order only if no ACTIVE order exists for this quotation
    const active = await Order.findOne({
      quotationId: q._id,
      status: { $nin: ["completed", "cancelled"] },
    });
    assert(!active, "An order is already in progress for this quotation");

    const advanceReceiptUrl = req.file
      ? `/uploads/receipts/${req.file.filename}`
      : undefined;

    const row = await Order.create({
      quotationId: q._id,
      customerId: q.customerId?._id || q.customerId,
      productId: q.productId?._id || q.productId,
      totalPrice: Number(q.finalPrice || 0),
      deliveryMode,
      deliveryAddress:
        deliveryMode === "delivery" ? deliveryAddress : undefined,
      status: "submitted",
      payments: {
        advance: {
          amount: advanceAmount != null ? Number(advanceAmount) : undefined,
          receiptUrl: advanceReceiptUrl,
          verified: false,
        },
      },
    });

    res.status(201).json({ message: "Order created", data: row });
  } catch (e) {
    console.error(e);
    res.status(e.status || 500).json({ message: e.message || "Server error" });
  }
}

/* ---------- GET /api/orders (list) ---------- */
// query: page, limit, status, customerId
async function getAll(req, res) {
  try {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 50);
    const { status } = req.query;

    const where = {};
    if (status) where.status = status;

    // Customers always see only their own orders (ignore query customerId)
    if (isCustomer(req)) {
      const tokCid = await customerIdFromToken(req);
      if (!tokCid)
        return res
          .status(403)
          .json({ message: "No customer profile for this account." });
      where.customerId = tokCid;
    } else if (req.query.customerId) {
      where.customerId = req.query.customerId;
    }

    const rows = await Order.find(where)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("quotationId", "quotationNo")
      .populate("productId", "productName")
      .populate("customerId", "first_name last_name name");

    res.json({ data: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

/* ---------- GET /api/orders/:id ---------- */
async function getOne(req, res) {
  try {
    const row = await Order.findById(req.params.id)
      .populate("quotationId", "quotationNo finalPrice")
      .populate("productId", "productName")
      .populate("customerId", "first_name last_name name email phone_number");
    if (!row) return res.status(404).json({ message: "Not found" });

    // Ownership guard for customers
    if (isCustomer(req)) {
      const tokCid = await customerIdFromToken(req);
      if (
        !tokCid ||
        String(row.customerId?._id || row.customerId) !== String(tokCid)
      ) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }

    res.json({ data: row });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

/* ---------- PUT /api/orders/:id/status (manager) ---------- */
async function updateStatus(req, res) {
  try {
    const { id } = req.params;
    const { nextStatus, etaDate, managerNote } = req.body;

    const o = await Order.findById(id);
    if (!o) return res.status(404).json({ message: "Order not found" });

    assert(
      ALLOWED[o.status]?.includes(nextStatus),
      `Invalid transition ${o.status} → ${nextStatus}`
    );

    // ---- Business rules ----
    if (nextStatus === "confirmed") {
      assert(isOrderManager(req), "Only Order Managers can confirm orders");
      assert(
        o?.payments?.advance?.verified === true,
        "Advance payment must be verified before confirming"
      );
    }

    if (nextStatus === "completed") {
      assert(
        o?.payments?.final?.verified === true,
        "Final payment must be verified before completing"
      );
    }

    if (nextStatus === "cancelled") {
      // Only SUBMITTED or CONFIRMED can be cancelled
      assert(
        o.status === "submitted" || o.status === "confirmed",
        "Cancellation is allowed only while the order is SUBMITTED or CONFIRMED"
      );
      // Require a reason
      assert(
        (managerNote || "").trim().length > 0,
        "Manager note is required to cancel an order"
      );

      // 🔴 NEW: when an order is cancelled, ADVANCE must be UNVERIFIED
      if (o.payments?.advance) {
        o.payments.advance.verified = false;
        o.payments.advance.verifiedAt = undefined;
        o.payments.advance.verifiedBy = undefined;
      }
      // (Optional: if you also want final to be cleared, uncomment)
      // if (o.payments?.final) {
      //   o.payments.final.verified = false;
      //   o.payments.final.verifiedAt = undefined;
      //   o.payments.final.verifiedBy = undefined;
      // }
    }

    // ---- Persist ----
    o.status = nextStatus;
    if (etaDate) o.etaDate = new Date(etaDate);
    if (managerNote !== undefined) o.managerNote = managerNote;

    await o.save();
    res.json({ message: "Status updated", data: o });
  } catch (e) {
    console.error(e);
    res.status(e.status || 500).json({ message: e.message });
  }
}

// Backend/Controllers/OrderController.js
/* ---------- PUT /api/orders/:id/final-payment (customer) ---------- */
// multipart field name: 'finalReceipt' — allowed when status is "ready"
async function uploadFinalPayment(req, res) {
  try {
    const { id } = req.params;
    const { amount } = req.body;

    const o = await Order.findById(id);
    if (!o) return res.status(404).json({ message: "Order not found" });

    // Final can be uploaded only when order is READY
    assert(o.status === "ready", "Final payment can be uploaded only when order is ready");

    // Ownership: customers upload only for their order
    if (isCustomer(req)) {
      const tokCid = await customerIdFromToken(req);
      if (!tokCid || String(o.customerId) !== String(tokCid)) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }

    const finalReceiptUrl = req.file ? `/uploads/receipts/${req.file.filename}` : undefined;
    assert(finalReceiptUrl, "finalReceipt file is required");

    // ----- Replacement rules -----
    const cur = o.payments?.final;
    if (cur?.receiptUrl) {
      // Only allow replacement if manager explicitly set Unverified (false)
      assert(
        cur.verified === false,
        "Final slip is pending review or already verified. Replacement is allowed only after the manager marks it Unverified."
      );
    }
    // -----------------------------

    // Set to PENDING (null) every time a new slip is uploaded
    o.payments = o.payments || {};
    o.payments.final = {
      amount:
        amount != null
          ? Number(amount)
          : (o.payments.final && o.payments.final.amount != null
              ? Number(o.payments.final.amount)
              : undefined),
      receiptUrl: finalReceiptUrl,
      verified: null,          // <- PENDING
      verifiedAt: undefined,
      verifiedBy: undefined,
    };

    await o.save();
    res.json({ message: "Final payment uploaded", data: o });
  } catch (e) {
    console.error(e);
    res.status(e.status || 500).json({ message: e.message || "Server error" });
  }
}



/* ---------- PUT /api/orders/:id/verify-payment (manager) ---------- */
async function verifyPayment(req, res) {
  try {
    const { id } = req.params;
    const { kind, verified } = req.body;

    assert(["advance", "final"].includes(kind), "Invalid kind");
    const o = await Order.findById(id);
    if (!o) return res.status(404).json({ message: "Order not found" });

    // 🔒 NEW: No payment (un)verification is allowed once cancelled
    assert(
      o.status !== "cancelled",
      "Payments cannot be (un)verified for a CANCELLED order"
    );

    if (kind === "advance") {
      // lock after confirm
      assert(
        o.status === "submitted",
        "Advance can only be verified while the order is SUBMITTED"
      );
    }

    if (kind === "final") {
      assert(
        o.status === "ready",
        "Final can only be verified when the order is READY"
      );

      // 👇 NEW: For delivery orders, a final receipt is required.
      // For pickup orders, allow verifying without a slip.
      if (o.deliveryMode === "delivery") {
        assert(o?.payments?.final?.receiptUrl, "Final receipt is missing");
      }
    }

    const slot = o.payments[kind] || {};
    slot.verified = !!verified;
    slot.verifiedAt = verified ? new Date() : undefined;

    // DO NOT auto-complete here; completion goes through updateStatus.
    o.payments[kind] = slot;

    await o.save();
    res.json({ message: "Payment verification updated", data: o });
  } catch (e) {
    console.error(e);
    res.status(e.status || 500).json({ message: e.message });
  }
}

/* ---------- DELETE /api/orders/:id ---------- */
async function remove(req, res) {
  try {
    const out = await Order.deleteOne({ _id: req.params.id });
    res.json({ message: "Deleted", deleted: out.deletedCount || 0 });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

/* ---------- GET /api/orders/bank-accounts ---------- */
async function getBankAccounts(_req, res) {
  res.json({
    data: [
      {
        bank: "Commercial Bank",
        accountName: "Sahitha Printers",
        accountNumber: "1234567890",
        branch: "Colombo",
      },
      {
        bank: "People's Bank",
        accountName: "Sahitha Printers",
        accountNumber: "9876543210",
        branch: "Maharagama",
      },
    ],
  });
}

/* ---------- GET /api/orders/confirmables (Owner dashboard) ---------- */
async function listConfirmables(req, res) {
  try {
    const page = Math.max(1, parseInt(req.query.page || "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit || "50", 10))
    );
    const statuses = (req.query.statuses || "submitted,confirmed")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const where = { status: { $in: statuses } };

    const [rows, total] = await Promise.all([
      Order.find(where)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("customerId", "first_name last_name name phone_number")
        .lean(),
      Order.countDocuments(where),
    ]);

    const data = await Promise.all(
      rows.map(async (o) => {
        const activeTasks = await Task.countDocuments({
          orderId: o._id,
          status: { $nin: ["done", "cancelled"] },
        });

        const customerName = o.customerId?.first_name
          ? `${o.customerId.first_name} ${o.customerId.last_name || ""}`.trim()
          : o.customerId?.name || "";

        return {
          orderId: o._id,
          orderNo: o.orderNo,
          customerName,
          phone: o.customerId?.phone_number || "",
          address:
            o.deliveryMode === "delivery" ? o.deliveryAddress || "" : "Pickup",
          dueDate: o.etaDate || null,
          status: o.status,
          taskCount: activeTasks,
        };
      })
    );

    res.json({
      meta: { page, limit, total, pages: Math.ceil(total / limit) },
      data,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

async function prodTasksDone(orderId) {
  const t = await Task.find({
    orderId,
    type: { $in: ["designing", "printing"] },
  })
    .select("type status")
    .lean();
  const d = t.find((x) => x.type === "designing");
  const p = t.find((x) => x.type === "printing");
  return !!(d && p && d.status === "done" && p.status === "done");
}

/* ---------- PUT /api/orders/:id/mark-ready (owner) ---------- */
async function markReady(req, res) {
  try {
    const { id } = req.params;
    const o = await Order.findById(id);
    if (!o) return res.status(404).json({ message: "Order not found" });

    const ok = await prodTasksDone(id);
    if (!ok)
      return res.status(409).json({
        message: "Both Designing and Working tasks must be DONE first.",
      });

    o.status = "ready";
    await o.save();
    res.json({ message: "Order marked as READY", data: o });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
}

/* ---------- PUT /api/orders/:id (customer edits while SUBMITTED) ---------- */
// multipart field name: 'advanceReceipt' (optional replace)
async function updateCustomerDraft(req, res) {
  try {
    const { id } = req.params;
    const { deliveryMode, deliveryAddress } = req.body;

    const o = await Order.findById(id);
    if (!o) return res.status(404).json({ message: "Order not found" });

    // Ownership + role check (only the owner customer may edit)
    if (!isCustomer(req)) return res.status(403).json({ message: "Forbidden" });
    const tokCid = await customerIdFromToken(req);
    if (!tokCid || String(o.customerId) !== String(tokCid)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    // Only while SUBMITTED
    assert(
      o.status === "submitted",
      "Order can be edited only while SUBMITTED"
    );

    // Validate delivery fields
    assert(
      ["pickup", "delivery"].includes(deliveryMode),
      "Invalid deliveryMode"
    );
    if (deliveryMode === "delivery") {
      assert(
        (deliveryAddress || "").trim().length > 0,
        "deliveryAddress is required"
      );
      o.deliveryAddress = deliveryAddress.trim();
    } else {
      o.deliveryAddress = undefined; // clear if switching to pickup
    }
    o.deliveryMode = deliveryMode;

    // Optional: replace advance receipt (re-verification required)
    if (req.file) {
      o.payments = o.payments || {};
      o.payments.advance = o.payments.advance || {};
      o.payments.advance.receiptUrl = `/uploads/receipts/${req.file.filename}`;
      // keep the same amount if already present; your app shows 30% fixed
      if (o.payments.advance.amount == null) {
        o.payments.advance.amount = Math.round((o.totalPrice || 0) * 0.3);
      }
      o.payments.advance.verified = false;
      o.payments.advance.verifiedAt = undefined;
      o.payments.advance.verifiedBy = undefined;
    }

    await o.save();
    res.json({ message: "Order updated", data: o });
  } catch (e) {
    console.error(e);
    res.status(e.status || 500).json({ message: e.message || "Server error" });
  }
}

module.exports = {
  create,
  getAll,
  getOne,
  updateStatus,
  uploadFinalPayment,
  verifyPayment,
  remove,
  getBankAccounts,
  listConfirmables,
  markReady,
  updateCustomerDraft, // ⬅️ new
};
