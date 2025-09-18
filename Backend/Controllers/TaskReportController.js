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

  const roleTotals = byEmployee.reduce((acc, r) => {
    const role = r.role || "Unknown";
    acc[role] = (acc[role] || 0) + r.total;
    return acc;
  }, {});

  const topPerformers = [...byEmployee].sort((a,b) => {
    if (b.completed !== a.completed) return b.completed - a.completed;
    if (a.late !== b.late) return a.late - b.late;
    return (a.employeeName||"").localeCompare(b.employeeName||"");
  }).slice(0, 5);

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
    lateTop,
    roleTotals,
    topPerformers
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

    // Force download
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    doc.pipe(res);

    // layout helpers
    const LEFT = 40;
    const RIGHT = 40 + 495;
    const LINE_Y_PAD = 4;
    const avgChar = 6;
    const truncateToWidth = (str, widthPx) => {
      const maxChars = Math.max(1, Math.floor(widthPx / avgChar));
      const s = String(str || "");
      return s.length > maxChars ? s.slice(0, maxChars - 1) + "…" : s;
    };
    const PAGE_BOTTOM_Y = 800;
    const ensureSpace = (h) => { if (doc.y + h > PAGE_BOTTOM_Y) doc.addPage(); };

    // drawing helpers
    function legendItem(x, y, color, label) {
      doc.save().rect(x, y, 10, 10).fill(color).restore();
      doc.fillColor("#000").fontSize(9).text(label, x + 14, y - 1);
    }
    function drawPieChart(centerX, centerY, radius, entries) {
      const total = entries.reduce((s,e)=>s+e.value,0) || 1;
      let angle = 0;
      entries.forEach(e => {
        const slice = (e.value / total) * 360;
        doc.save()
           .moveTo(centerX, centerY)
           .fillColor(e.color)
           .arc(centerX, centerY, radius, angle, angle + slice)
           .lineTo(centerX, centerY)
           .fill()
           .restore();
        angle += slice;
      });
      doc.circle(centerX, centerY, radius).strokeColor("#888").lineWidth(0.5).stroke();
    }
    function drawBarChart(x, y, width, height, labels, values, colors) {
      const maxV = Math.max(...values, 1);
      const barGap = 16;
      const barCount = values.length;
      const barWidth = Math.min(60, (width - (barGap * (barCount + 1))) / barCount);
      let cx = x + barGap;

      values.forEach((v, i) => {
        const h = Math.round((v / maxV) * (height - 30));
        const bx = cx;
        const by = y + (height - h);
        doc.save().rect(bx, by, barWidth, h).fill(colors[i] || "#666").restore();
        doc.fillColor("#000").fontSize(9)
           .text(String(v), bx, by - 12, { width: barWidth, align: "center" });
        doc.fillColor("#000").fontSize(9)
           .text(labels[i], bx - 6, y + height + 2, { width: barWidth + 12, align: "center" });
        cx += barWidth + barGap;
      });

      doc.strokeColor("#888").lineWidth(0.5)
         .moveTo(x, y + height).lineTo(x + width, y + height).stroke();
    }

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

    // Overall Trends & Insights
    doc.moveDown(0.8).fontSize(12).text("Overall Trends & Insights", { underline: true });
    doc.fontSize(10);
    doc.text(`• ${p.completed}% tasks completed – strong performance.`);
    doc.text(`• ${t.late} late tasks → need improvement in scheduling.`);

    // Charts (bar under pie)
    const chartsTopY = doc.y + 12;

    const pieEntries = [
      { label: "Completed",    value: t.completed,  color: "#19a974" },
      { label: "In Progress",  value: t.inProgress, color: "#357edd" },
      { label: "Pending",      value: t.pending,    color: "#ffb700" },
      { label: "Late",         value: t.late,       color: "#e7040f" },
    ];

    doc.fontSize(11).text("Task distribution by status", LEFT, chartsTopY - 2);
    const pieCX = LEFT + 140;
    const pieCY = chartsTopY + 95;
    const pieR  = 75;
    drawPieChart(pieCX, pieCY, pieR, pieEntries);

    let ly = chartsTopY + 30;
    pieEntries.forEach(e => { legendItem(LEFT + 260, ly, e.color, `${e.label} (${e.value})`); ly += 16; });

    // role bar chart directly under pie
    const roles = Object.keys(report.roleTotals);
    if (!roles.includes("worker")) report.roleTotals.worker = report.roleTotals.worker || 0;
    if (!roles.includes("designer")) report.roleTotals.designer = report.roleTotals.designer || 0;

    const barLabels = Object.keys(report.roleTotals);
    const barValues = barLabels.map(k => report.roleTotals[k]);
    const barColors = barLabels.map(k => {
      if (k.toLowerCase() === "worker") return "#6c71c4";
      if (k.toLowerCase() === "designer") return "#2aa198";
      return "#839496";
    });

    const barTitleY = pieCY + pieR + 30;
    doc.fontSize(11).text("Task distribution by role", LEFT, barTitleY);
    const barX = LEFT, barY = barTitleY + 12, barW = 495, barH = 170;
    drawBarChart(barX, barY, barW, barH, barLabels, barValues, barColors);

    // ---- start Employee-wise table on a new page ----
    doc.addPage();

    // Employee-wise table
    doc.fontSize(12).text("Employee-wise Task Summary", LEFT, undefined, { underline: true, width: 495 });
    doc.moveDown(0.3).fontSize(10);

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

    doc.font("Helvetica-Bold");
    cols.forEach(c => { doc.text(c.label, x, y, { width: c.width }); x += c.width; });
    doc.font("Helvetica");
    y += 16;
    doc.moveTo(LEFT, y - LINE_Y_PAD).lineTo(RIGHT, y - LINE_Y_PAD).stroke();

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

    // ---------- FIX: advance cursor after table (prevents overlap) ----------
    doc.strokeColor("#ddd").moveTo(LEFT, y + 6).lineTo(RIGHT, y + 6).stroke();
    doc.y = y + 14;    // move writing cursor below the table
    // ---------------------------------------------------------------

    // Top Performers (full width)
    ensureSpace(120);
    doc.fontSize(12).text("Top Performers", LEFT, undefined, { underline: true, width: 495 });
    doc.moveDown(0.4).fontSize(10);

    report.topPerformers.forEach((r, idx) => {
      const onTimeCompleted = Math.max(0, r.completed - Math.min(r.late, r.completed));
      const onTimePct = r.completed > 0 ? Math.round((onTimeCompleted / r.completed) * 100) : 0;
      const line = `${idx + 1}. ${r.employeeName} (${r.completed}/${r.total} tasks completed – ${onTimePct}% on time${r.late ? `, ${r.late} late` : ""})`;
      ensureSpace(22);
      doc.text(line, LEFT, undefined, { width: 495, align: "left" });
    });

    // Late spotlight
    if (report.lateTop.length) {
      ensureSpace(90);
      doc.moveDown(0.6);
      doc.fontSize(12).text("Late Tasks (Top 5)", LEFT, undefined, { underline: true, width: 495 });
      doc.moveDown(0.4).fontSize(10);
      report.lateTop.forEach((r, i) => {
        ensureSpace(18);
        const line = `${i + 1}. ${r.title} [${r.type}] — ${r.employeeName} (${r.role}) — Order ${r.orderId} — Due: ${fmt(r.dueDate)}`;
        doc.text(line, LEFT, undefined, { width: 495, align: "left" });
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
