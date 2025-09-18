// Backend/jobs/dueJobs.js
const cron = require("node-cron");
const Task = require("../Model/Task");
const Worker = require("../Model/Worker");
const Notification = require("../Model/Notification");
const { createAndSend } = require("../services/notificationService");

// helper → get Person IDs of recipients from a task (creator? workers?)
async function resolveRecipients(task) {
  // Based on your schema: Worker has person_id
  const workerIds = [task.assignedTo].filter(Boolean);
  const workers = await Worker.find({ _id: { $in: workerIds } }).select("person_id").lean();
  const personIds = workers.map((w) => w.person_id).filter(Boolean);
  return [...new Set(personIds)];
}

// prevent duplicates of the same type for a user + task
async function alreadySent(type, userId, taskId) {
  return !!(await Notification.exists({ type, userId, taskId }));
}

function startDueJobs() {
  // every 10 minutes
  cron.schedule("*/10 * * * *", async () => {
    const now = new Date();
    const soon = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // due soon
    const dueSoon = await Task.find({
      status: { $nin: ["done", "cancelled"] },
      dueDate: { $gte: now, $lte: soon },
    }).lean();

    for (const t of dueSoon) {
      const recipients = await resolveRecipients(t);
      if (recipients.length === 0) continue;

      // check for each recipient
      const need = [];
      for (const uid of recipients) {
        if (!(await alreadySent("task.due.soon", uid, t._id))) need.push(uid);
      }
      if (need.length) {
        await createAndSend({
          userIds: need,
          type: "task.due.soon",
          title: "Task due soon",
          message: `“${t.title}” is due within 24 hours`,
          taskId: t._id,
          orderId: t.orderId,
          actionUrl: `/tasks/${t._id}`,
        });
      }
    }

    // overdue
    const overdue = await Task.find({
      status: { $nin: ["done", "cancelled"] },
      dueDate: { $lt: now },
    }).lean();

    for (const t of overdue) {
      const recipients = await resolveRecipients(t);
      if (recipients.length === 0) continue;

      const need = [];
      for (const uid of recipients) {
        if (!(await alreadySent("task.overdue", uid, t._id))) need.push(uid);
      }
      if (need.length) {
        await createAndSend({
          userIds: need,
          type: "task.overdue",
          title: "Task overdue",
          message: `“${t.title}” is now overdue`,
          taskId: t._id,
          orderId: t.orderId,
          actionUrl: `/tasks/${t._id}`,
        });
      }
    }
  });
}

module.exports = { startDueJobs };
