const mongoose = require("mongoose");
const Task = require("../Model/Task");
const RawMaterial = require("../Model/RawMaterial");
const TaskUsage = require("../Model/TaskUsage");
const StockTransaction = require("../Model/StockTransaction");
// ADD
const { checkMaterial } = require("./stockMonitor");

function toId(x) { return (x && x._id) ? x._id : x; }

exports.getUsage = async (req, res) => {
  try {
    const { id } = req.params; // taskId
    const row = await TaskUsage.findOne({ task: id })
      .sort({ createdAt: -1 })
      .populate("task", "title orderId type status")
      .populate("orderId", "orderNo")
      .populate("submittedBy", "usermail")
      .populate("items.material", "materialId name uom");
    return res.json({ data: row || null });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

/**
 * Worker/designer submits or replaces usage for a task.
 * Body: { items: [{ material: ObjectId, qty: Number, note? }], note? }
 * Rules:
 *  - Task must be DONE
 *  - If an existing usage is APPROVED => no edits
 *  - Otherwise upsert and set status=pending
 */
exports.submitUsage = async (req, res) => {
   try {
   // extra safety: even if route middleware changes later, enforce here
    if (req.user?.role !== "worker") {
      return res.status(403).json({ message: "Only workers can submit material usage." });
   }
     const { id } = req.params; // taskId
     const { items = [], note = "" } = req.body || {};

    const task = await Task.findById(id).select("orderId type status");
    if (!task) return res.status(404).json({ message: "Task not found" });

    if (String(task.status) !== "done") {
      return res.status(409).json({ message: "Usage can be submitted only after the task is marked as DONE." });
    }

    // Basic validation
    const clean = (Array.isArray(items) ? items : [])
      .map(i => ({ material: toId(i.material), qty: Number(i.qty || 0), note: i.note }))
      .filter(i => mongoose.Types.ObjectId.isValid(i.material) && i.qty > 0);

    if (clean.length === 0) {
      return res.status(400).json({ message: "Provide at least one valid material with qty > 0" });
    }

    // If already approved, block edits
    const approved = await TaskUsage.findOne({ task: id, status: "approved" }).lean();
    if (approved) {
      return res.status(409).json({ message: "This usage is already approved and cannot be modified." });
    }

    // Upsert: one pending/draft per task
    const existing = await TaskUsage.findOne({ task: id, status: { $in: ["pending", "rejected", "draft"] } });
    let row;
    if (existing) {
      existing.items = clean;
      existing.note = note;
      existing.status = "pending";
      existing.submittedAt = new Date();
      existing.submittedBy = req.user?._id;
      row = await existing.save();
    } else {
      row = await TaskUsage.create({
        task: id,
        orderId: task.orderId,
        items: clean,
        note,
        status: "pending",
        submittedAt: new Date(),
        submittedBy: req.user?._id,
      });
    }

    return res.status(201).json({ message: "Usage submitted", data: row });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

/** Manager inbox (default pending) */
exports.listUsageInbox = async (req, res) => {
  try {
    const status = (req.query.status || "pending").split(",").map(s => s.trim()).filter(Boolean);
    const where = status.length ? { status: { $in: status } } : {};
    const rows = await TaskUsage.find(where)
      .sort({ submittedAt: -1 })
      .populate("task", "title type")
      .populate("orderId", "orderNo")
      .populate("submittedBy", "usermail")
      .populate("items.material", "materialId name uom");
    return res.json({ data: rows });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

/**
 * Approve/reject usage.
 * On approve: atomically decrement stock; block if any item would go < 0.
 * If blocked, respond 409 with { details: [{id, code, name, uom, needed, available}] }.
 */
exports.verifyUsage = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { usageId } = req.params;
    const { approve, note = "" } = req.body || {};

    let u = await TaskUsage.findById(usageId).session(session);
    if (!u) throw new Error("Usage not found");
    if (u.status !== "pending") throw new Error("Only pending usage can be verified");

    if (!approve) {
      u.status = "rejected";
      u.verifiedAt = new Date();
      u.verifiedBy = req.user?._id;
      u.verifierNote = note;
      await u.save({ session });
      await session.commitTransaction(); session.endSession();
      return res.json({ message: "Usage rejected", data: u });
    }

    // Collapse required quantities per material
    const needs = new Map();
    for (const it of u.items || []) {
      const k = String(it.material);
      needs.set(k, (needs.get(k) || 0) + Math.abs(Number(it.qty || 0)));
    }

    // 1) Preload current stocks for nice error messages
    const mats = await RawMaterial.find({ _id: { $in: Array.from(needs.keys()) } })
      .select("_id materialId name uom quantity")
      .session(session)
      .lean();
    const byId = new Map(mats.map(m => [String(m._id), m]));

    // 2) Atomically apply each decrement ONLY if enough stock (quantity >= need)
    const insufficient = [];
    for (const [id, need] of needs.entries()) {
      const resUpd = await RawMaterial.updateOne(
        { _id: id, quantity: { $gte: need } },
        { $inc: { quantity: -need } },
        { session }
      );
      if (resUpd.modifiedCount !== 1) {
        const m = byId.get(String(id)) || {};
        insufficient.push({
          id,
          code: m.materialId,
          name: m.name,
          uom: m.uom,
          needed: need,
          available: m.quantity ?? 0,
        });
      }
    }

    if (insufficient.length) {
      await session.abortTransaction(); session.endSession();
      return res.status(409).json({
        message: "Insufficient stock for one or more materials. Approval was cancelled.",
        details: insufficient,
      });
    }

    // 3) Log one StockTransaction
    await StockTransaction.create([{
      type: "consumption",
      orderId: u.orderId,
      taskId: u.task,
      actor: u.submittedBy,
      verifiedBy: req.user?._id,
      note,
      items: Array.from(needs.entries()).map(([id, q]) => ({ material: id, qty: -q })),
    }], { session });

    // 4) Mark usage approved
    u.status = "approved";
    u.verifiedAt = new Date();
    u.verifiedBy = req.user?._id;
    u.verifierNote = note;
    await u.save({ session });

    await session.commitTransaction();
    session.endSession();

    // ADD — trigger low-stock checks for every affected material
    const io = req.app.get("io");
    await Promise.all(Array.from(needs.keys()).map(id => checkMaterial(io, id)));

    // return populated doc
    const populated = await TaskUsage.findById(u._id)
      .populate("task", "title type")
      .populate("orderId", "orderNo")
      .populate("submittedBy", "usermail")
      .populate("verifiedBy", "usermail")
      .populate("items.material", "materialId name uom");
    return res.json({ message: "Usage approved and stock updated", data: populated });
  } catch (e) {
    try { await session.abortTransaction(); } catch {}
    session.endSession();
    return res.status(500).json({ message: e.message });
  }
};
