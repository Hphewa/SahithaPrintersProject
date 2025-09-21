// Backend/Controllers/DeliveryController.js
const Delivery = require("../Model/Delivery");
const Order = require("../Model/Order");
const Worker = require("../Model/Worker");

function pick(obj, keys) {
  const o = {};
  keys.forEach((k) => {
    if (obj[k] !== undefined) o[k] = obj[k];
  });
  return o;
}

// ---- helper: resolve workerId of logged-in person (support several token shapes)
async function resolveWorkerId(req) {
  const personId =
    req.user?.person_id || // most common in your app
    req.user?.personId ||
    req.user?.id ||
    req.user?._id ||
    null;

  if (!personId) return null;
  const w = await Worker.findOne({ person_id: personId }).lean();
  return w?._id || null;
}

// helper: "final payment verified" across shapes
function isFinalPaid(order) {
  return (
    order?.finalVerified === true ||
    order?.final_payment_verified === true ||
    order?.finalReceiptVerified === true ||
    order?.final_receipt_verified === true ||
    order?.finalPayment?.verified === true ||
    order?.payments?.final?.verified === true ||
    order?.final?.verified === true
  );
}

// ---------- CREATE (by order) ----------
exports.createForOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { assignedTo, deliveryDate, address, note } = req.body;

    const order = await Order.findById(orderId).populate("customerId");
    if (!order) return res.status(404).json({ message: "Order not found" });

    const status = String(order.status || "").toLowerCase();
    const deliveryMode = order.deliveryMode || order.delivery_mode || "pickup";

    if (status !== "completed") {
      return res
        .status(400)
        .json({ message: "Order must be COMPLETED to assign delivery" });
    }
    if (deliveryMode !== "delivery") {
      return res
        .status(400)
        .json({
          message:
            "Order delivery mode is 'pickup' – cannot assign delivery",
        });
    }
    if (!isFinalPaid(order)) {
      return res
        .status(400)
        .json({
          message:
            "Final payment must be verified before assigning delivery",
        });
    }

    const existing = await Delivery.findOne({ orderId });
    const payload = {
      orderId,
      assignedTo,
      address:
        address ||
        order.deliveryAddress ||
        order.delivery_address ||
        "",
      deliveryDate: deliveryDate ? new Date(deliveryDate) : new Date(),
      note: note || "",
      status: "assigned_to_rider",
    };

    const created =
      existing && existing.status === "cancelled"
        ? await Delivery.findByIdAndUpdate(
            existing._id,
            {
              ...payload,
              dispatchDate: null,
              completedAt: null,
              distanceKm: 0,
              cancelReason: "",
              cancelNote: "",
            },
            { new: true }
          )
        : await Delivery.create(payload);

    res.json({ data: created });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- LIST (owner)  — with optional ?from=YYYY-MM-DD&to=YYYY-MM-DD ----------
exports.list = async (req, res) => {
  try {
    const { from, to } = req.query || {};
    const q = {};
    if (from || to) {
      q.deliveryDate = {};
      if (from) q.deliveryDate.$gte = new Date(from);
      if (to) q.deliveryDate.$lte = new Date(to + "T23:59:59.999Z");
    }

    const rows = await Delivery.find(q)
      .populate({ path: "orderId", populate: { path: "customerId" } })
      .populate("assignedTo")
      .sort({ deliveryDate: 1 });

    res.json({ data: rows });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- LIST (for the current delivery worker) — with optional range ----------
exports.listForMe = async (req, res) => {
  try {
    const workerId = await resolveWorkerId(req);

    // IMPORTANT: 403 (forbidden) when signed-in but not mapped to a Worker
    if (!workerId) {
      return res
        .status(403)
        .json({
          message:
            "Your account is not linked to a Worker (delivery) profile.",
        });
    }

    const { from, to } = req.query || {};
    const q = { assignedTo: workerId };
    if (from || to) {
      q.deliveryDate = {};
      if (from) q.deliveryDate.$gte = new Date(from);
      if (to) q.deliveryDate.$lte = new Date(to + "T23:59:59.999Z");
    }

    const rows = await Delivery.find(q)
      .populate({ path: "orderId", populate: { path: "customerId" } })
      .populate("assignedTo")
      .sort({ deliveryDate: 1 });

    res.json({ data: rows });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- GET by order ----------
exports.getByOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const row = await Delivery.findOne({ orderId })
      .populate({ path: "orderId", populate: { path: "customerId" } })
      .populate("assignedTo");
    res.json({ data: row });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- GET one ----------
exports.getOne = async (req, res) => {
  try {
    const row = await Delivery.findById(req.params.id)
      .populate({ path: "orderId", populate: { path: "customerId" } })
      .populate("assignedTo");
    if (!row) return res.status(404).json({ message: "Not found" });
    res.json({ data: row });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- UPDATE editable fields (while assigned) ----------
exports.update = async (req, res) => {
  try {
    const row = await Delivery.findById(req.params.id);
    if (!row) return res.status(404).json({ message: "Not found" });
    if (!["pending_dispatch", "assigned_to_rider"].includes(row.status)) {
      return res.status(400).json({
        message:
          "Can only edit while status is 'pending_dispatch' or 'assigned_to_rider'",
      });
    }

    const updates = pick(req.body, [
      "assignedTo",
      "address",
      "deliveryDate",
      "note",
    ]);
    if (updates.deliveryDate)
      updates.deliveryDate = new Date(updates.deliveryDate);

    const updated = await Delivery.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true }
    );
    res.json({ data: updated });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- UPDATE STATUS (rich states) ----------
const ALLOWED = new Set([
  "pending_dispatch",
  "assigned_to_rider",
  "dispatched",
  "out_for_delivery",
  "arriving_soon",
  "at_location",
  "delivered",
  "attempted",
  "delayed",
  "cancelled",
]);

exports.updateStatus = async (req, res) => {
  try {
    const row = await Delivery.findById(req.params.id);
    if (!row) return res.status(404).json({ message: "Not found" });

    const { status } = req.body;
    if (!ALLOWED.has(status))
      return res.status(400).json({ message: "Invalid status" });

    const patch = { status };
    if (status === "dispatched" && !row.dispatchDate)
      patch.dispatchDate = new Date();
    if (status === "delivered" && !row.completedAt)
      patch.completedAt = new Date();
    if (status === "assigned_to_rider") {
      patch.dispatchDate = null;
      patch.completedAt = null;
    }

    const updated = await Delivery.findByIdAndUpdate(
      req.params.id,
      patch,
      { new: true }
    );
    res.json({ data: updated });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- COMPLETE (success form) ----------
exports.complete = async (req, res) => {
  try {
    const { id } = req.params;
    const { dispatchDate, completedAt, distanceKm, note } = req.body;

    const set = {
      status: "delivered",
      completedAt: completedAt ? new Date(completedAt) : new Date(),
      note: note || "",
    };
    if (dispatchDate) set.dispatchDate = new Date(dispatchDate);
    if (distanceKm != null) set.distanceKm = Number(distanceKm) || 0;

    const updated = await Delivery.findByIdAndUpdate(
      id,
      { $set: set },
      { new: true }
    );
    res.json({ data: updated });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- CANCEL (reasoned) ----------
exports.cancelWithReason = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason, note } = req.body;

    const row = await Delivery.findById(id);
    if (!row) return res.status(404).json({ message: "Not found" });
    if (row.status === "delivered")
      return res.status(400).json({ message: "Already delivered" });

    const updated = await Delivery.findByIdAndUpdate(
      id,
      {
        status: "cancelled",
        cancelReason: reason || "",
        cancelNote: note || "",
      },
      { new: true }
    );
    res.json({ data: updated });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- Legacy cancel (keep) ----------
exports.cancel = async (req, res) => {
  try {
    const row = await Delivery.findById(req.params.id);
    if (!row) return res.status(404).json({ message: "Not found" });
    if (row.status === "delivered")
      return res.status(400).json({ message: "Already delivered" });

    const updated = await Delivery.findByIdAndUpdate(
      req.params.id,
      { status: "cancelled" },
      { new: true }
    );
    res.json({ data: updated });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
