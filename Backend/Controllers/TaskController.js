// Backend/Controllers/TaskController.js
const Task   = require("../Model/Task");
const Worker = require("../Model/Worker");
const Order  = require("../Model/Order");

// ---------- helpers ----------
const ACTIVE = new Set(["assigned", "in_progress", "blocked"]);
const NEXT_PHASE = { designing: "printing", printing: "delivery" };
const ROLE_BY_PHASE = { designing: "designer", printing: "worker", delivery: "delivery" };
const ORDER_STATUS_FOR_PHASE = { designing: "designing", printing: "printing", delivery: "ready" };

const isActive = s => ACTIVE.has(s);

// atomic clamp (MongoDB 4.2+ pipeline update)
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

function pctFromActive(active) {  // 1 active task = 10%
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

// ---------- CRUD ----------
exports.listByOrder = async (req, res) => {
  try {
    const items = await Task.find({ orderId: req.params.orderId })
      .populate("assignedTo", "name worker_role phone_number profile_image_path task_count_active")
      .sort({ createdAt: -1 })
      .lean();
    res.json({ data: items });
  } catch (e) { res.status(500).json({ message: e.message }); }
};

exports.createForOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { title, description = "", remarks = "", type, assignedTo, priority = "medium", status = "assigned", dueDate } = req.body;

    if (!title)      return res.status(400).json({ message: "title is required" });
    if (!type)       return res.status(400).json({ message: "type is required" });
    if (!assignedTo) return res.status(400).json({ message: "assignedTo is required" });

    // role guard
    const needRole = ROLE_BY_PHASE[type];
    const assignee = await Worker.findById(assignedTo).select("worker_role").lean();
    if (!assignee) return res.status(404).json({ message: "Assignee not found" });
    if ((assignee.worker_role || "").toLowerCase() !== needRole) {
      return res.status(400).json({ message: `Assignee must be a ${needRole}` });
    }

    const row = await Task.create({
      orderId, title, description, remarks, type,
      assignedTo, priority, status,
      dueDate: dueDate ? new Date(dueDate) : undefined,
      completedAt: status === "done" ? new Date() : undefined,
    });

    // counters
    if (isActive(row.status))       await incWorker(row.assignedTo, { active: +1, total: +1 });
    else if (row.status === "done") await incWorker(row.assignedTo, { completed: +1, total: +1 });
    else                            await incWorker(row.assignedTo, { total: +1 });

    // nudge order status
    const nudged = ORDER_STATUS_FOR_PHASE[row.type];
    if (nudged) await Order.updateOne({ _id: orderId }, { $set: { status: nudged } });

    res.status(201).json({ message: "Task created", data: row });
  } catch (e) { res.status(500).json({ message: e.message }); }
};

exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const before = await Task.findById(id).lean();
    if (!before) return res.status(404).json({ message: "Task not found" });

    const set = {};
    const allowed = ["title","description","remarks","type","assignedTo","priority","status","dueDate"];
    for (const k of allowed) if (k in req.body) set[k] = req.body[k];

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

exports.nextPhase = async (req, res) => {
  try {
    const { id } = req.params;
    const current = await Task.findById(id).lean();
    if (!current) return res.status(404).json({ message: "Task not found" });
    if (current.status !== "done") return res.status(400).json({ message: "Current task must be 'done' first." });

    const nextType = NEXT_PHASE[current.type];
    if (!nextType) return res.status(400).json({ message: "No next phase for this task type." });

    const needRole = ROLE_BY_PHASE[nextType];
    const assignee = await Worker
      .findOne({ worker_role: needRole })
      .sort({ task_count_active: 1, createdAt: 1 })
      .select("_id name")
      .lean();
    if (!assignee) return res.status(409).json({ message: `No available ${needRole}.` });

    const next = await Task.create({
      orderId:   current.orderId,
      title:     `${nextType[0].toUpperCase()+nextType.slice(1)} task`,
      description: current.description || "",
      remarks:     "",
      type:      nextType,
      assignedTo: assignee._id,
      priority:   "medium",
      status:     "assigned",
    });

    await incWorker(assignee._id, { active: +1, total: +1 });

    const newOrderStatus = ORDER_STATUS_FOR_PHASE[nextType];
    if (newOrderStatus) await Order.updateOne({ _id: current.orderId }, { $set: { status: newOrderStatus } });

    res.status(201).json({ message: `Next phase '${nextType}' created.`, data: next });
  } catch (e) { res.status(500).json({ message: e.message }); }
};
