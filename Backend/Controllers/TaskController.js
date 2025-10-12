// Backend/Controllers/TaskController.js
const Task      = require("../Model/Task");
const Worker    = require("../Model/Worker");
const Order     = require("../Model/Order");
const Quotation = require("../Model/Quotation"); // (not used directly but OK)

// --- notifications ---
const { createAndSend } = require("../services/notificationService");

// === NEW: models for the usage flow ===
const TaskUsage   = require("../Model/TaskUsage");      // ensure path exists
const RawMaterial = require("../Model/RawMaterial");

const ACTIVE = new Set(["assigned", "in_progress", "blocked"]);
const ROLE_BY_PHASE = { designing: "designer", printing: "worker", delivery: "delivery" };

/* ============================== Helpers ============================== */
const isActive = (s) => ACTIVE.has(s);

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

async function readNeedDate(orderId) {
  const o = await Order.findById(orderId)
    .populate("quotationId", "needDate need_date")
    .lean();
  if (!o) return null;
  return (
    o.needDate ||
    o.need_date ||
    o.quotationId?.needDate ||
    o.quotationId?.need_date ||
    null
  );
}

async function incWorker(workerId, { active = 0, completed = 0, total = 0 } = {}) {
  if (!workerId) return;
  await Worker.updateOne(
    { _id: workerId },
    [
      {
        $set: {
          task_count_active:    { $max: [0, { $add: ["$task_count_active",   active   ] }] },
          task_count_completed: { $max: [0, { $add: ["$task_count_completed", completed] }] },
          task_count:           { $max: [0, { $add: ["$task_count",          total    ] }] },
        }
      }
    ]
  );
}

function pctFromActive(active) {
  const p = Math.min((Number(active) || 0) * 10, 100);
  return Math.round(p);
}

/* ---- notifications: resolve recipients robustly (Worker -> Person) ---- */
async function workerIdsToPersonIds(workerIds = []) {
  if (!workerIds || workerIds.length === 0) return [];
  const workers = await Worker.find({ _id: { $in: workerIds.filter(Boolean) } })
    .select("person_id personId userId account person")
    .lean();

  const ids = [];
  for (const w of workers) {
    const candidates = [w.person_id, w.personId, w.userId, w.account, w.person];
    for (const c of candidates) if (c) ids.push(String(c));
  }
  return [...new Set(ids)];
}

/**
 * Recipients = assignee's Person + (optional) creator.
 * - includeCreator: boolean
 * - creatorId: Person id of current user
 */
async function recipientsForTask(task, { includeCreator = false, creatorId = null } = {}) {
  const workerPeople = await workerIdsToPersonIds([task.assignedTo]);
  const set = new Set(workerPeople);
  if (includeCreator && creatorId) set.add(String(creatorId));
  return [...set];
}

/* ---- notification title/message helpers ---- */
function titleForCreate(type) {
  if (type === "designing") return "Designing task created";
  if (type === "printing")  return "Printing task created";
  if (type === "delivery")  return "Delivery task created";
  return "New task created";
}

function messageForCreate(row) {
  if (row.type === "designing") return `Designing task “${row.title}” was created`;
  if (row.type === "printing")  return `Printing task “${row.title}” was created`;
  if (row.type === "delivery")  return `Delivery task “${row.title}” was created`;
  return `“${row.title}” was created`;
}

function titleForStatus(to) {
  const map = {
    in_progress: "Task started",
    done:        "Task completed",
    blocked:     "Task blocked",
    assigned:    "Task assigned",
  };
  return map[to] || "Task status updated";
}

/* ============================== Controllers ============================== */

// ---------- assignees picker (role-filtered) ----------
async function assigneesHandler(req, res) {
  try {
    const { type } = req.query; // designing | printing | delivery
    if (!type) return res.status(400).json({ message: "type is required" });

    const role = ROLE_BY_PHASE[type];
    const rows = await Worker.find({ worker_role: role })
      .select("name worker_role task_count_active task_count profile_image_path phone_number")
      .sort({ task_count_active: 1, createdAt: 1 })
      .lean();

    const data = rows.map((w) => ({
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
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
}
exports.assignees = assigneesHandler;
exports.listAssigneesByType = assigneesHandler; // alias

// ---------- list by order ----------
exports.listByOrder = async (req, res) => {
  try {
    const items = await Task.find({ orderId: req.params.orderId })
      .populate({
        path: "orderId",
        populate: [
          {
            path: "quotationId",
            populate: [{ path: "sizeId", select: "size label name width height" }],
          },
        ],
      })
      .populate("assignedTo", "name worker_role phone_number profile_image_path task_count_active")
      .sort({ createdAt: -1 })
      .lean();

    // normalize size: ensure label is present for UI
    for (const t of items) {
      const s = t?.orderId?.quotationId?.sizeId;
      if (s && s.size && !s.label && !s.name) s.label = s.size;
    }

    res.json({ data: items });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- create with business rules (RELAXED for overdue orders) ----------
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
      dueDate,
      relaxNeedDate = false, // optional hint from frontend; server also infers overdue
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
      const mode = (order.deliveryMode || order.delivery_mode || "").toLowerCase();
      const okStatus = String(order.status || "").toLowerCase() === "completed";
      const okMode   = mode === "delivery";
      if (!okStatus || !okMode) {
        return res.status(400).json({ message: "Delivery can only be assigned when the order is COMPLETED and delivery mode is 'delivery'." });
      }
      const existsDelivery = await Task.findOne({ orderId, type: "delivery" }).lean();
      if (existsDelivery) {
        return res.status(409).json({ message: "Delivery task already exists for this order." });
      }
    }

    // ---- due date validation (relaxed for overdue orders) ----
    const due = new Date(dueDate);
    due.setHours(0, 0, 0, 0);
    const today = startOfToday();
    if (due < today) return res.status(400).json({ message: "Due date cannot be in the past." });

    if (type === "designing" || type === "printing") {
      const need = await readNeedDate(orderId);
      if (need) {
        const needD = new Date(need);
        needD.setHours(0, 0, 0, 0);
        const isOverdue = needD < today;

        // If NOT overdue -> keep strict rule: due <= needDate.
        // If overdue     -> allow any due >= today (ignore the upper bound).
        if (!isOverdue && due > needD && !relaxNeedDate) {
          return res.status(400).json({ message: "Due date must be on or before the quotation need date." });
        }
      }
    }

    const row = await Task.create({
      orderId, title, description, remarks, type,
      assignedTo, priority, status,
      dueDate: due,
      completedAt: status === "done" ? new Date() : undefined,
    });

    // --- notifications: task.created ---
    try {
      const creatorId = req.user?.personId || req.user?._id || req.user?.id || null;
      const userIds = await recipientsForTask(row, { includeCreator: true, creatorId });
      if (userIds.length) {
        await createAndSend({
          userIds,
          type: "task.created",
          title: titleForCreate(row.type),
          message: messageForCreate(row),
          taskId: row._id,
          orderId: row.orderId,
          actionUrl: `/tasks/${row._id}`,
          meta: { type: row.type, priority: row.priority, status: row.status },
        });
      }
    } catch (_) { /* swallow notify error */ }

    // counters
    if (isActive(row.status))       await incWorker(row.assignedTo, { active: +1, total: +1 });
    else if (row.status === "done") await incWorker(row.assignedTo, { completed: +1, total: +1 });
    else                            await incWorker(row.assignedTo, { total: +1 });

    // nudge order status for production phases
    if (row.type === "designing")  await Order.updateOne({ _id: orderId }, { $set: { status: "designing" } });
    if (row.type === "printing")   await Order.updateOne({ _id: orderId }, { $set: { status: "printing" } });

    res.status(201).json({ message: "Task created", data: row });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- update (keeps counters consistent; RELAXED for overdue orders) ----------
exports.update = async (req, res) => {
  try {
    const id = req.params.id || req.params.taskId;
    const before = await Task.findById(id).lean();
    if (!before) return res.status(404).json({ message: "Task not found" });

    const set = {};
    const allowed = ["title","description","remarks","type","assignedTo","priority","status","dueDate"];
    for (const k of allowed) if (k in req.body) set[k] = req.body[k];

    // if dueDate provided, re-validate window for prod phases
    if ("dueDate" in set && (before.type === "designing" || before.type === "printing")) {
      const due = new Date(set.dueDate);
      due.setHours(0, 0, 0, 0);
      const today = startOfToday();
      if (due < today) return res.status(400).json({ message: "Due date cannot be in the past." });

      const need = await readNeedDate(before.orderId);
      if (need) {
        const needD = new Date(need);
        needD.setHours(0, 0, 0, 0);
        const isOverdue = needD < today;

        // When not overdue, keep strict rule. When overdue, allow any due >= today.
        if (!isOverdue && due > needD) {
          return res.status(400).json({ message: "Due date must be on or before the quotation need date." });
        }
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

    // --- notifications after update ---
    try {
      const creatorId = req.user?.personId || req.user?._id || req.user?.id || null;
      const userIds = await recipientsForTask(after, { includeCreator: true, creatorId });

      // status change
      if (before.status !== after.status) {
        await createAndSend({
          userIds,
          type: "task.status.changed",
          title: titleForStatus(after.status),
          message: `“${after.title}” → ${after.status}`,
          taskId: after._id,
          orderId: after.orderId,
          actionUrl: `/tasks/${after._id}`,
          meta: { from: before.status, to: after.status },
        });
      }

      // reassigned
      if (String(before.assignedTo) !== String(after.assignedTo)) {
        const oldPeople = await workerIdsToPersonIds([before.assignedTo]);
        const newPeople = await workerIdsToPersonIds([after.assignedTo]);

        if (newPeople.length) {
          await createAndSend({
            userIds: [...new Set([...newPeople, creatorId].filter(Boolean))],
            type: "task.assigned",
            title: "You were assigned a task",
            message: `You are now assigned to “${after.title}”`,
            taskId: after._id,
            orderId: after.orderId,
            actionUrl: `/tasks/${after._id}`,
          });
        }
        if (oldPeople.length) {
          await createAndSend({
            userIds: [...new Set([...oldPeople, creatorId].filter(Boolean))],
            type: "task.unassigned",
            title: "Task reassigned",
            message: `“${after.title}” has been reassigned`,
            taskId: after._id,
            orderId: after.orderId,
            actionUrl: `/tasks/${after._id}`,
          });
        }
      }
    } catch (_) { /* swallow notify error */ }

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
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- delete ----------
exports.remove = async (req, res) => {
  try {
    const id = req.params.id || req.params.taskId;
    const before = await Task.findById(id).lean();
    if (!before) return res.status(404).json({ message: "Task not found" });

    await Task.deleteOne({ _id: id });

    if (isActive(before.status))       await incWorker(before.assignedTo, { active: -1 });
    else if (before.status === "done") await incWorker(before.assignedTo, { completed: -1 });

    res.json({ message: "Task deleted" });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

/* ------------------------------ For Me ------------------------------ */

// resolve workerId of the logged-in person
async function resolveWorkerId(req) {
  const personId = req.user?.personId || req.user?.id || req.user?._id;
  if (!personId) return null;
  const w = await Worker.findOne({ person_id: personId });
  return w?._id || null;
}

// GET /api/tasks/for-me?type=designing|printing&status=...
exports.listForMe = async (req, res) => {
  try {
    const workerId = await resolveWorkerId(req);
    if (!workerId) return res.status(401).json({ message: "Worker not found for current user" });

    const { type, status } = req.query;
    const q = { assignedTo: workerId };
    if (type)   q.type = type;
    if (status) q.status = status;

    // priority order: high > medium > low
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    const rows = await Task.find(q)
      .populate({
        path: "orderId",
        populate: [
          { path: "customerId" },
          {
            path: "quotationId",
            populate: [
              { path: "productId",   select: "productName" },
              { path: "sizeId",      select: "size label name width height" },
              { path: "paperTypeId", select: "paperType" },
            ],
          },
        ],
      })
      .populate("assignedTo")
      .lean();

    // normalize size for UI
    for (const t of rows) {
      const s = t?.orderId?.quotationId?.sizeId;
      if (s && s.size && !s.label && !s.name) s.label = s.size;
    }

    rows.sort((a, b) => {
      const ap = priorityOrder[a.priority] ?? 9;
      const bp = priorityOrder[b.priority] ?? 9;
      if (ap !== bp) return ap - bp;
      const ad = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const bd = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      return ad - bd;
    });

    res.json({ data: rows });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

/* ================================================================================================================
 *                                     MATERIAL USAGE  (NEW)
 * ================================================================================================================
 *
 * Endpoints used by:
 *  - Workers: submit/update usage while task is DONE and usage not yet approved
 *  - Inventory manager: inbox + approve/reject
 */

// GET /api/tasks/:id/usage  (worker can view what they submitted)
exports.getUsage = async (req, res) => {
  try {
    const taskId = req.params.id || req.params.taskId;
    let u = await TaskUsage.findOne({ task: taskId })
      .populate("items.material", "materialId name uom")
      .populate("submittedBy", "usermail")
      .populate("orderId", "orderNo")
      .lean();
    if (!u) return res.json({ data: null });
    res.json({ data: u });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// POST /api/tasks/:id/usage  (worker submit or edit)
exports.submitUsage = async (req, res) => {
  try {
    const taskId = req.params.id || req.params.taskId;
    const { items = [], note = "" } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "items[] is required" });
    }
    for (const it of items) {
      if (!it.material || Number(it.qty) <= 0) {
        return res.status(400).json({ message: "Each item needs material and qty > 0" });
      }
    }

    const task = await Task.findById(taskId).populate("orderId", "orderNo");
    if (!task) return res.status(404).json({ message: "Task not found" });

    // 🔒 Only when task is DONE
    if (String(task.status) !== "done") {
      return res.status(409).json({ message: "Usage can be submitted only after the task is marked as DONE." });
    }

    // verify materials exist (optional hard check)
    const materialIds = [...new Set(items.map(i => i.material))];
    const existsCount = await RawMaterial.countDocuments({ _id: { $in: materialIds } });
    if (existsCount !== materialIds.length) {
      return res.status(400).json({ message: "One or more materials are invalid" });
    }

    let usage = await TaskUsage.findOne({ task: taskId });

    if (usage && usage.status === "approved") {
      return res.status(409).json({ message: "This usage is already approved and cannot be modified." });
    }

    if (!usage) {
      usage = await TaskUsage.create({
        task: taskId,
        orderId: task.orderId,
        items: items.map(i => ({ material: i.material, qty: Number(i.qty) })),
        note,
        submittedBy: req.user?._id,
        submittedAt: new Date(),
        status: "pending",
      });
    } else {
      usage.items = items.map(i => ({ material: i.material, qty: Number(i.qty) }));
      usage.note = note;
      usage.submittedBy = req.user?._id;
      usage.submittedAt = new Date();
      usage.status = "pending"; // reset so manager sees it again
      await usage.save();
    }

    usage = await TaskUsage.findById(usage._id)
      .populate("items.material", "materialId name uom")
      .populate("submittedBy", "usermail")
      .populate("orderId", "orderNo");

    res.json({ data: usage });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// GET /api/tasks/usage/inbox?status=pending|approved|rejected|all  (inventory manager)
exports.usageInbox = async (req, res) => {
  try {
    const { status } = req.query;
    const q = {};
    if (status && status !== "all") q.status = status;

    const rows = await TaskUsage.find(q)
      .sort({ submittedAt: -1 })
      .populate("orderId", "orderNo")
      .populate("task", "title")
      .populate("submittedBy", "usermail")
      .populate("items.material", "materialId name uom")
      .lean();

    res.json({ data: rows });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// ---------- get one (for deep-link from bell) ----------
exports.getOne = async (req, res) => {
  try {
    const { id } = req.params;
    const row = await Task.findById(id)
      .populate({
        path: "orderId",
        populate: [
          { path: "customerId" },
          {
            path: "quotationId",
            populate: [
              { path: "productId",   select: "productName" },
              { path: "sizeId",      select: "size label name width height" },
              { path: "paperTypeId", select: "paperType" },
            ],
          },
        ],
      })
      .populate("assignedTo")
      .lean();

    if (!row) return res.status(404).json({ message: "Task not found" });

    // normalize size for UI
    const s = row?.orderId?.quotationId?.sizeId;
    if (s && s.size && !s.label && !s.name) s.label = s.size;

    res.json({ data: row });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

// PUT /api/tasks/usage/:usageId/verify  (inventory manager)
// body: { approve: boolean, note?: string }
exports.verifyUsage = async (req, res) => {
  const session = await RawMaterial.startSession();
  session.startTransaction();
  try {
    const { usageId } = req.params;
    const { approve, note = "" } = req.body || {};

    let usage = await TaskUsage.findById(usageId);
    if (!usage) {
      await session.abortTransaction();
      return res.status(404).json({ message: "Usage record not found" });
    }
    if (usage.status === "approved") {
      await session.abortTransaction();
      return res.status(409).json({ message: "Usage already approved." });
    }

    if (approve) {
      // collapse quantities per material
      const map = new Map();
      for (const it of (usage.items || [])) {
        const k = String(it.material);
        map.set(k, (map.get(k) || 0) + Number(it.qty || 0));
      }

      // apply deductions
      for (const [matId, qty] of map.entries()) {
        if (qty <= 0) continue;
        await RawMaterial.updateOne(
          { _id: matId },
          { $inc: { quantity: -qty } },
          { session }
        );
      }

      usage.status = "approved";
      usage.verifiedAt = new Date();
      usage.verifiedBy = req.user?._id || null;
      usage.managerNote = note || "";
      await usage.save({ session });
    } else {
      usage.status = "rejected";
      usage.verifiedAt = new Date();
      usage.verifiedBy = req.user?._id || null;
      usage.managerNote = note || "";
      await usage.save({ session });
    }

    await session.commitTransaction();
    session.endSession();

    usage = await TaskUsage.findById(usageId)
      .populate("orderId", "orderNo")
      .populate("task", "title")
      .populate("submittedBy", "usermail")
      .populate("verifiedBy", "usermail")
      .populate("items.material", "materialId name uom")
      .lean();

    res.json({ data: usage });
  } catch (e) {
    try { await session.abortTransaction(); } catch {}
    session.endSession();
    res.status(500).json({ message: e.message });
  }
};

// GET /api/tasks (owner view)
exports.listAll = async (req, res) => {
  try {
    const {
      q = "",
      status = "",
      priority = "",
      type = "",
      assignee = "",
      dueFrom = "",
      dueTo = "",
      page = 1,
      pageSize = 20,
      sort = "priorityThenDue"
    } = req.query;

    const p = Math.max(1, Number(page) || 1);
    const sz = Math.min(100, Math.max(1, Number(pageSize) || 20));

    const query = {};
    if (status)   query.status = status;
    if (priority) query.priority = priority;
    if (type)     query.type = type;
    if (assignee) query.assignedTo = assignee;

    if (q) query.title = { $regex: String(q).trim(), $options: "i" };

    if (dueFrom || dueTo) {
      query.dueDate = {};
      if (dueFrom) query.dueDate.$gte = new Date(dueFrom);
      if (dueTo)   query.dueDate.$lte = new Date(dueTo);
    }

    const cursor = Task.find(query)
      .populate({
        path: "orderId",
        select: "orderNo status customerId quotationId",
        populate: [
          { path: "customerId", select: "first_name last_name name" },
          { path: "quotationId", select: "sizeId", populate: [{ path: "sizeId", select: "size label name width height" }] }
        ]
      })
      .populate({ path: "assignedTo", select: "name worker_role task_count_active" })
      .lean();

    if (sort === "dueDate") cursor.sort({ dueDate: 1, createdAt: -1 });
    else if (sort === "created") cursor.sort({ createdAt: -1 });
    else cursor.sort({ dueDate: 1, createdAt: -1 });

    const [rows, total] = await Promise.all([
      cursor.skip((p - 1) * sz).limit(sz),
      Task.countDocuments(query),
    ]);

    // normalize size for UI
    for (const t of rows) {
      const s = t?.orderId?.quotationId?.sizeId;
      if (s && s.size && !s.label && !s.name) s.label = s.size;
    }

    const prioWeight = (v) => (v === "high" ? 0 : v === "medium" ? 1 : v === "low" ? 2 : 5);
    for (const t of rows) {
      const active = t?.assignedTo?.task_count_active || 0;
      t.workloadPct = Math.min(100, Math.max(0, Math.round(Number(active) * 10)));
      t._prioW = prioWeight(t.priority);
    }
    if (sort === "priorityThenDue") {
      rows.sort((a, b) => {
        if (a._prioW !== b._prioW) return a._prioW - b._prioW;
        const ad = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
        const bd = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
        return ad - bd;
      });
    }
    rows.forEach((r) => delete r._prioW);

    res.json({ data: rows, page: p, pageSize: sz, total });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
