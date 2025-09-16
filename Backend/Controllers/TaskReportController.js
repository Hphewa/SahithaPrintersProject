// Backend/Controllers/TaskReportController.js
const PDFDocument = require("pdfkit");
const Task = require("../Model/Task");
const Worker = require("../Model/Worker");

// ---------- helpers ----------
function startOfDay(d = new Date()) { d.setHours(0, 0, 0, 0); return d; }
function endOfDay(d = new Date())   { d.setHours(23, 59, 59, 999); return d; }
function fmt(d) {
  if (!d) return "-";
  const x = new Date(d);
  return x.toLocaleDateString() + " " + x.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function pct(n, total) { return total ? Math.round((n / total) * 100) : 0; }

function parseRange(q) {
  // dateBy: created | due  (default = created)
  const dateBy = (q.dateBy || "created").toLowerCase();
  let from = q.from ? new Date(q.from) : startOfDay(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  let to   = q.to   ? new Date(q.to)   : endOfDay(new Date());
  if (isNaN(from)) from = startOfDay();
  if (isNaN(to))   to   = endOfDay();
  const field = dateBy === "due" ? "dueDate" : "createdAt";
  return { field, from, to };
}

// ---------- shared aggregator (JSON + PDF) ----------
async function buildReport(query) {
  const { field, from, to } = parseRange(query);
  const today0 = startOfDay();

  const pipeline = [
    { $match: { [field]: { $gte: from, $lte: to } } },
    { $lookup: {
        from: "workers",
        localField: "assignedTo",
        foreignField: "_id",
        as: "worker"
      }
    },
    { $unwind: "$worker" },
    { $addFields: {
        isDone:       { $eq: ["$status", "done"] },
        isInProgress: { $eq: ["$status", "in_progress"] },
        isPending:    { $in: ["$status", ["assigned", "blocked"]] },
        isLate:       { $and: [ { $lt: ["$dueDate", today0] }, { $ne: ["$status", "done"] } ] },
        role: "$worker.worker_role",
        employeeName: "$worker.name",
      }
    },
    { $group: {
        _id: "$assignedTo",
        employeeId:   { $first: "$assignedTo" },
        employeeName: { $first: "$employeeName" },
        role:         { $first: "$role" },
        total:        { $sum: 1 },
        completed:    { $sum: { $cond: ["$isDone", 1, 0] } },
        in_progress:  { $sum: { $cond: ["$isInProgress", 1, 0] } },
        pending:      { $sum: { $cond: ["$isPending", 1, 0] } },
        late:         { $sum: { $cond: ["$isLate", 1, 0] } },
      }
    },
    { $sort: { late: -1, in_progress: -1, employeeName: 1 } }
  ];

  const byEmployee = await Task.aggregate(pipeline);

  const totals = byEmployee.reduce((acc, r) => {
    acc.total      += r.total;
    acc.completed  += r.completed;
    acc.inProgress += r.in_progress;
    acc.pending    += r.pending;
    acc.late       += r.late;
    return acc;
  }, { total: 0, completed: 0, inProgress: 0, pending: 0, late: 0 });

  const lateTop = await Task.aggregate([
    { $match: {
        [field]: { $gte: from, $lte: to },
        status:  { $ne: "done" },
        dueDate: { $lt: startOfDay() }
      }
    },
    { $lookup: {
        from: "workers",
        localField: "assignedTo",
        foreignField: "_id",
        as: "worker"
      }
    },
    { $unwind: "$worker" },
    { $project: {
        orderId: 1, title: 1, type: 1, dueDate: 1,
        employeeName: "$worker.name",
        role: "$worker.worker_role"
      }
    },
    { $sort: { dueDate: 1 } },
    { $limit: 5 }
  ]);

  return {
    range: { field, from, to },
    totals,
    percentages: {
      completed:  pct(totals.completed, totals.total),
      inProgress: pct(totals.inProgress, totals.total),
      pending:    pct(totals.pending, totals.total),
      late:       pct(totals.late, totals.total),
    },
    byEmployee,
    lateTop
  };
}

// ---------- routes ----------
exports.getJSON = async (req, res) => {
  try {
    const report = await buildReport(req.query);
    res.json({ generatedAt: new Date(), ...report });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

exports.getPDF = async (req, res) => {
  try {
    const report = await buildReport(req.query);

    const doc = new PDFDocument({ margin: 40, size: "A4" });
    const filename = `task-report_${new Date().toISOString().slice(0,16).replace(/[:T]/g,"-")}.pdf`;

    // Force download (not preview)
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    doc.pipe(res);

    // layout helpers
    const LEFT = 40;
    const RIGHT = 40 + 495; // printable width
    const LINE_Y_PAD = 4;
    const avgChar = 6; // rough char width for truncation
    const truncateToWidth = (str, widthPx) => {
      const maxChars = Math.max(1, Math.floor(widthPx / avgChar));
      const s = String(str || "");
      return s.length > maxChars ? s.slice(0, maxChars - 1) + "…" : s;
    };

    // Header
    doc.fontSize(16)
      .text("Sahitha Printers", LEFT, undefined, { continued: true })
      .fontSize(16)
      .text(" – Task Management Report");
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor("#555")
      .text(`Generated: ${fmt(new Date())}`)
      .text(
        `Period (${report.range.field === "dueDate" ? "due date" : "created date"}): ` +
        `${fmt(report.range.from)}  →  ${fmt(report.range.to)}`
      );
    doc.moveDown(0.6).fillColor("#000");
    doc.moveTo(LEFT, doc.y).lineTo(RIGHT, doc.y).stroke();

    // Summary Dashboard
    doc.moveDown(0.8).fontSize(12).text("Summary Dashboard", { underline: true });
    const t = report.totals, p = report.percentages;
    doc.fontSize(10);
    doc.text(`Total Tasks      : ${t.total}`);
    doc.text(`Completed        : ${t.completed} (${p.completed}%)`);
    doc.text(`In Progress      : ${t.inProgress} (${p.inProgress}%)`);
    doc.text(`Pending/Blocked  : ${t.pending} (${p.pending}%)`);
    doc.text(`Late             : ${t.late} (${p.late}%)`);

    // Employee-wise table
    doc.moveDown(1).fontSize(12).text("Employee-wise Task Summary", { underline: true });
    doc.moveDown(0.3).fontSize(10);

    // widths sum to 495 so it fits one page width
    const cols = [
      { key: "employeeName", label: "Employee",    width: 140 },
      { key: "role",         label: "Role",        width: 70  },
      { key: "total",        label: "Total",       width: 50  },
      { key: "completed",    label: "Completed",   width: 65  },
      { key: "in_progress",  label: "In Progress", width: 70  },
      { key: "pending",      label: "Pending",     width: 60  },
      { key: "late",         label: "Late",        width: 40  },
    ];

    let y = doc.y + 2;
    let x = LEFT;

    // header row
    doc.font("Helvetica-Bold");
    cols.forEach(c => { doc.text(c.label, x, y, { width: c.width }); x += c.width; });
    doc.font("Helvetica");
    y += 16;
    doc.moveTo(LEFT, y - LINE_Y_PAD).lineTo(RIGHT, y - LINE_Y_PAD).stroke();

    // rows
    report.byEmployee.forEach(row => {
      x = LEFT;
      cols.forEach(c => {
        const v = truncateToWidth(row[c.key], c.width);
        doc.text(String(v ?? ""), x, y, { width: c.width });
        x += c.width;
      });
      y += 16;
      if (y > 760) { doc.addPage(); y = 50; }
    });

    // Late spotlight
    if (report.lateTop.length) {
      doc.addPage();
      doc.fontSize(12).text("Late Tasks (Top 5)", { underline: true });
      doc.moveDown(0.4).fontSize(10);
      report.lateTop.forEach((r, i) => {
        doc.text(`${i + 1}. ${r.title} [${r.type}] — ${r.employeeName} (${r.role}) — ` +
                 `Order ${r.orderId} — Due: ${fmt(r.dueDate)}`);
      });
    }

    // Footer
    doc.moveDown(1);
    doc.fontSize(9).fillColor("#666")
      .text("Generated by Owner · For internal use only", LEFT, 800, { align: "center" });

    doc.end();
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
