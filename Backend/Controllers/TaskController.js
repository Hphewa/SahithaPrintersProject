// Backend/Controllers/TaskController.js
const Task   = require("../Model/Task");
const Worker = require("../Model/Worker");
const Order  = require("../Model/Order");
const Quotation = require("../Model/Quotation");

const ACTIVE = new Set(["assigned", "in_progress", "blocked"]);
const ROLE_BY_PHASE = { designing: "designer", printing: "worker", delivery: "delivery" };

// ---------- helpers ----------
const isActive = s => ACTIVE.has(s);

function startOfToday() {
  const d = new Date();
  d.setHours(0,0,0,0);
  return d;
}

async function readNeedDate(orderId) {
  const o = await Order.findById(orderId)
    .populate("quotationId", "needDate need_date")
    .lean();
  if (!o) return null;
  return o.needDate || o.need_date || o.quotationId?.needDate || o.quotationId?.need_date || null;
}

async function incWorker(workerId, { active = 0, completed = 0, total = 0 } = {}) {
  if (!workerId) return;
  await Worker.updateOne(
    { _id: workerId },
    [
      {
        $set: {
          task_count_active:   { $max: [0, { $add: ["$task_count_active",   active   ] }] },
          task_count_completed:{ $max: [0, { $add: ["$task_count_completed", completed] }] },
          task_count:          { $max: [0, { $add: ["$task_count",          total    ] }] },
        }
      }
    ]
  );
}

function pctFromActive(active) {
  const p = Math.min((Number(active)||0) * 10, 100);
  return Math.round(p);
}

// ---------- assignees picker (role-filtered) ----------
exports.assignees = async (req, res) => {
  try {
    const { type } = req.query; // designing | printing | delivery
    if (!type) return res.status(400).json({ message: "type is required" });

    const role = ROLE_BY_PHASE[type];
    const rows = await Worker.find({ worker_role: role })
      .select("name worker_role task_count_active task_count profile_image_path phone_number")
      .sort({ task_count_active: 1, createdAt: 1 })
      .lean();

    const data = rows.map(w => ({
      _id: w._id,
      name: w.name,
      role: w.worker_role,
      phone: w.phone_number,
      active: w.task_count_active || 0,
      total: w.task_count || 0,
      workloadPct: pctFromActive(w.task_count_active || 0),
      avatar: w.profile_image_path || "",
    }));
    res.json({ data });
  } catch (e) { res.status(500).json({ message: e.message }); }
};

// ---------- list ----------
exports.listByOrder = async (req, res) => {
  try {
    const items = await Task.find({ orderId: req.params.orderId })
      .populate("assignedTo", "name worker_role phone_number profile_image_path task_count_active")
      .sort({ createdAt: -1 })
      .lean();
    res.json({ data: items });
  } catch (e) { res.status(500).json({ message: e.message }); }
};

// ---------- create with business rules ----------
exports.createForOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const {
      title,
      description = "",
      remarks = "",
      type,
      assignedTo,
      priority = "medium",
      status = "assigned",
      dueDate
    } = req.body;

    if (!title)      return res.status(400).json({ message: "title is required" });
    if (!type)       return res.status(400).json({ message: "type is required" });
    if (!assignedTo) return res.status(400).json({ message: "assignedTo is required" });
    if (!dueDate)    return res.status(400).json({ message: "dueDate is required" });

    const order = await Order.findById(orderId).lean();
    if (!order) return res.status(404).json({ message: "Order not found" });

    // role guard
    const needRole = ROLE_BY_PHASE[type];
    const assignee = await Worker.findById(assignedTo).select("worker_role").lean();
    if (!assignee) return res.status(404).json({ message: "Assignee not found" });
    if ((assignee.worker_role || "").toLowerCase() !== needRole) {
      return res.status(400).json({ message: `Assignee must be a ${needRole}` });
    }

    // uniqueness + gate rules
    if (type === "designing" || type === "printing") {
      const exists = await Task.findOne({ orderId, type }).lean();
      if (exists) return res.status(409).json({ message: `This order already has a '${type}' task.` });
    }

    if (type === "printing") {
      const designing = await Task.findOne({ orderId, type: "designing" }).lean();
      if (!designing || designing.status !== "done") {
        return res.status(400).json({ message: "Designing task must be DONE before creating the worker/printing task." });
      }
    }

    if (type === "delivery") {
      if (order.status !== "ready") {
        return res.status(400).json({ message: "You can assign Delivery only after the order is READY." });
      }
      const existsDelivery = await Task.findOne({ orderId, type: "delivery" }).lean();
      if (existsDelivery) return res.status(409).json({ message: "Delivery task already exists for this order." });
    }

    // due date validation: today .. needDate (for designing/printing)
    const due = new Date(dueDate);
    due.setHours(0,0,0,0);
    const today = startOfToday();

    if (due < today) return res.status(400).json({ message: "Due date cannot be in the past." });

    if (type === "designing" || type === "printing") {
      const need = await readNeedDate(orderId);
      if (need) {
        const needD = new Date(need);
        needD.setHours(0,0,0,0);
        if (due > needD) return res.status(400).json({ message: "Due date must be on or before the quotation need date." });
      }
    }

    const row = await Task.create({
      orderId, title, description, remarks, type,
      assignedTo, priority, status,
      dueDate: due,
      completedAt: status === "done" ? new Date() : undefined,
    });

    // counters
    if (isActive(row.status))       await incWorker(row.assignedTo, { active: +1, total: +1 });
    else if (row.status === "done") await incWorker(row.assignedTo, { completed: +1, total: +1 });
    else                            await incWorker(row.assignedTo, { total: +1 });

    // nudge order status for production phases
    if (row.type === "designing")  await Order.updateOne({ _id: orderId }, { $set: { status: "designing" } });
    if (row.type === "printing")   await Order.updateOne({ _id: orderId }, { $set: { status: "printing" } });

    res.status(201).json({ message: "Task created", data: row });
  } catch (e) { res.status(500).json({ message: e.message }); }
};

// ---------- update (keeps counters consistent) ----------
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const before = await Task.findById(id).lean();
    if (!before) return res.status(404).json({ message: "Task not found" });

    const set = {};
    const allowed = ["title","description","remarks","type","assignedTo","priority","status","dueDate"];
    for (const k of allowed) if (k in req.body) set[k] = req.body[k];

    // if dueDate provided, re-validate window for prod phases
    if ("dueDate" in set && (before.type === "designing" || before.type === "printing")) {
      const due = new Date(set.dueDate);
      due.setHours(0,0,0,0);
      const today = startOfToday();
      if (due < today) return res.status(400).json({ message: "Due date cannot be in the past." });
      const need = await readNeedDate(before.orderId);
      if (need) {
        const needD = new Date(need); needD.setHours(0,0,0,0);
        if (due > needD) return res.status(400).json({ message: "Due date must be on or before the quotation need date." });
      }
      set.dueDate = due;
    }

    // forbid changing type to break uniqueness rules for designing/printing
    if ("type" in set && set.type !== before.type) {
      if (set.type === "designing" || set.type === "printing") {
        const exists = await Task.findOne({ orderId: before.orderId, type: set.type, _id: { $ne: id } }).lean();
        if (exists) return res.status(409).json({ message: `This order already has a '${set.type}' task.` });
      }
    }

    // role guard if type/assignee changes
    const newType = set.type || before.type;
    const newAssignee = set.assignedTo || before.assignedTo;
    if (set.type || set.assignedTo) {
      const needRole = ROLE_BY_PHASE[newType];
      const assignee = await Worker.findById(newAssignee).select("worker_role").lean();
      if (!assignee) return res.status(404).json({ message: "Assignee not found" });
      if ((assignee.worker_role || "").toLowerCase() !== needRole) {
        return res.status(400).json({ message: `Assignee must be a ${needRole}` });
      }
    }

    // completed timestamp
    if ("status" in set) {
      if (set.status === "done") set.completedAt = new Date();
      if (before.status === "done" && set.status !== "done") set.completedAt = undefined;
    }

    const after = await Task.findByIdAndUpdate(id, { $set: set }, { new: true, runValidators: true }).lean();

    // counters moves
    const wasActive = isActive(before.status);
    const nowActive = isActive(after.status);

    if (wasActive && !nowActive) {
      await incWorker(before.assignedTo, { active: -1 });
      if (after.status === "done") await incWorker(after.assignedTo, { completed: +1 });
    } else if (!wasActive && nowActive) {
      await incWorker(after.assignedTo, { active: +1 });
      if (before.status === "done") await incWorker(before.assignedTo, { completed: -1 });
    } else if (before.status === "done" && after.status !== "done") {
      await incWorker(after.assignedTo, { completed: -1 });
    } else if (before.status !== "done" && after.status === "done") {
      await incWorker(after.assignedTo, { completed: +1 });
    }

    // reassignment while active
    if (String(before.assignedTo) !== String(after.assignedTo)) {
      if (nowActive) {
        await incWorker(before.assignedTo, { active: -1 });
        await incWorker(after.assignedTo,  { active: +1 });
      }
    }

    res.json({ message: "Task updated", data: after });
  } catch (e) { res.status(500).json({ message: e.message }); }
};

// ---------- delete ----------
exports.remove = async (req, res) => {
  try {
    const { id } = req.params;
    const before = await Task.findById(id).lean();
    if (!before) return res.status(404).json({ message: "Task not found" });

    await Task.deleteOne({ _id: id });

    if (isActive(before.status))       await incWorker(before.assignedTo, { active: -1 });
    else if (before.status === "done") await incWorker(before.assignedTo, { completed: -1 });

    res.json({ message: "Task deleted" });
  } catch (e) { res.status(500).json({ message: e.message }); }
};
