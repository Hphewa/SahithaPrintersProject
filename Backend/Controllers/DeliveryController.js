// Backend/Controllers/DeliveryController.js
const Delivery = require("../Model/Delivery");
const Order = require("../Model/Order");

function pick(obj, keys) {
  const o = {};
  keys.forEach(k => { if (obj[k] !== undefined) o[k] = obj[k]; });
  return o;
}

// helper: match the many shapes you use in the project for "final payment verified"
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

// POST /api/deliveries/by-order/:orderId
// POST /api/deliveries/by-order/:orderId
exports.createForOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { assignedTo, deliveryDate, address, note } = req.body;

    const order = await Order.findById(orderId).populate("customerId");
    if (!order) return res.status(404).json({ message: "Order not found" });

    const status = String(order.status || "").toLowerCase();
    const deliveryMode = order.deliveryMode || order.delivery_mode || "pickup";

    // ✅ NEW RULES: must be COMPLETED, delivery mode must be 'delivery', and final payment must be verified
    if (status !== "completed") {
      return res.status(400).json({ message: "Order must be COMPLETED to assign delivery" });
    }
    if (deliveryMode !== "delivery") {
      return res.status(400).json({ message: "Order delivery mode is 'pickup' – cannot assign delivery" });
    }
    if (!isFinalPaid(order)) {
      return res.status(400).json({ message: "Final payment must be verified before assigning delivery" });
    }

    // One active delivery per order (allow reusing a previously-cancelled record)
    const existing = await Delivery.findOne({ orderId });
    if (existing && existing.status !== "cancelled") {
      return res.status(409).json({ message: "Delivery already assigned for this order" });
    }

    const payload = {
      orderId,
      assignedTo,
      address: address || order.deliveryAddress || order.delivery_address || "",
      deliveryDate: deliveryDate ? new Date(deliveryDate) : new Date(),
      note: note || ""
    };

    const created =
      existing && existing.status === "cancelled"
        ? await Delivery.findByIdAndUpdate(
            existing._id,
            { ...payload, status: "assigned", dispatchDate: null, completedAt: null },
            { new: true }
          )
        : await Delivery.create(payload);

    // (optional) keep: // await Order.findByIdAndUpdate(orderId, { deliveryAssigned: true });

    res.json({ data: created });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// GET /api/deliveries
exports.list = async (req, res) => {
  try {
    const rows = await Delivery.find({})
      .populate({ path: "orderId", populate: { path: "customerId" } })
      .populate("assignedTo");
    res.json({ data: rows });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// GET /api/deliveries/by-order/:orderId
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

// GET /api/deliveries/:id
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

// PUT /api/deliveries/:id
exports.update = async (req, res) => {
  try {
    const row = await Delivery.findById(req.params.id);
    if (!row) return res.status(404).json({ message: "Not found" });
    if (row.status !== "assigned") {
      return res.status(400).json({ message: "Can only edit while status is 'assigned'" });
    }

    const updates = pick(req.body, ["assignedTo", "address", "deliveryDate", "note"]);
    if (updates.deliveryDate) updates.deliveryDate = new Date(updates.deliveryDate);

    const updated = await Delivery.findByIdAndUpdate(req.params.id, updates, { new: true });
    res.json({ data: updated });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// PUT /api/deliveries/:id/status
exports.updateStatus = async (req, res) => {
  try {
    const row = await Delivery.findById(req.params.id);
    if (!row) return res.status(404).json({ message: "Not found" });

    const { status } = req.body;
    if (!["assigned", "in_transit", "delivered", "cancelled"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const patch = { status };
    if (status === "in_transit" && !row.dispatchDate) patch.dispatchDate = new Date();
    if (status === "delivered" && !row.completedAt) patch.completedAt = new Date();
    if (status === "assigned") { patch.dispatchDate = null; patch.completedAt = null; }

    const updated = await Delivery.findByIdAndUpdate(req.params.id, patch, { new: true });
    res.json({ data: updated });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// DELETE /api/deliveries/:id (or treat as cancel)
exports.cancel = async (req, res) => {
  try {
    const row = await Delivery.findById(req.params.id);
    if (!row) return res.status(404).json({ message: "Not found" });
    if (row.status === "in_transit" || row.status === "delivered") {
      return res.status(400).json({ message: "Cannot cancel after start" });
    }
    const updated = await Delivery.findByIdAndUpdate(req.params.id, { status: "cancelled" }, { new: true });
    res.json({ data: updated });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
