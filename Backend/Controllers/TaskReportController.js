// Backend/Controllers/TaskReportController.js
const PDFDocument = require("pdfkit");
const Task = require("../Model/Task");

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
  let from = q.from ? new Date(q.from)
                    : startOfDay(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  let to   = q.to   ? new Date(q.to) : endOfDay(new Date());
  if (isNaN(from)) from = startOfDay();
  if (isNaN(to))   to   = endOfDay();
  const field = dateBy === "due" ? "dueDate" : "createdAt";
  return { field, from, to };
}

// ---------- shared aggregator ----------
async function buildReport(query) {
  const { field, from, to } = parseRange(query);
  const today0 = startOfDay();

  const pipeline = [
    { $match: { [field]: { $gte: from, $lte: to } } },
    { $lookup: { from: "workers", localField: "assignedTo", foreignField: "_id", as: "worker" } },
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

  const donutAgg = await Task.aggregate([
    { $match: { [field]: { $gte: from, $lte: to } } },
    { $addFields: {
        isDone:       { $eq: ["$status", "done"] },
        isInProgress: { $eq: ["$status", "in_progress"] },
        isPending:    { $in: ["$status", ["assigned", "blocked"]] },
        isLate:       { $and: [ { $lt: ["$dueDate", today0] }, { $ne: ["$status", "done"] } ] },
      }
    },
    { $group: {
        _id: null,
        completed:   { $sum: { $cond: ["$isDone", 1, 0] } },
        inProgress:  { $sum: { $cond: [ { $and: ["$isInProgress", { $not: ["$isLate"] }] }, 1, 0 ] } },
        pending:     { $sum: { $cond: [ { $and: ["$isPending",    { $not: ["$isLate"] }] }, 1, 0 ] } },
        late:        { $sum: { $cond: ["$isLate", 1, 0] } }
      }
    },
    { $project: {
        completed: 1,
        inProgress: 1,
        pending: 1,
        late: 1,
        donutTotal: { $add: ["$completed", "$inProgress", "$pending"] }
      }
    }
  ]);
  const donut = donutAgg[0] || { completed: 0, inProgress: 0, pending: 0, late: 0, donutTotal: 0 };

  const lateTop = await Task.aggregate([
    { $match: { [field]: { $gte: from, $lte: to }, status: { $ne: "done" }, dueDate: { $lt: startOfDay() } } },
    { $lookup: { from: "workers", localField: "assignedTo", foreignField: "_id", as: "worker" } },
    { $unwind: "$worker" },
    { $project: { orderId: 1, title: 1, type: 1, dueDate: 1, employeeName: "$worker.name", role: "$worker.worker_role" } },
    { $sort: { dueDate: 1 } },
    { $limit: 5 }
  ]);

  // Role reductions (for insights + mini bars)
  const roleBreakdown = byEmployee.reduce((acc, r) => {
    const role = (r.role || "Unknown").toLowerCase();
    if (!acc[role]) acc[role] = { total: 0, completed: 0, in_progress: 0, pending: 0, late: 0 };
    acc[role].total       += r.total;
    acc[role].completed   += r.completed;
    acc[role].in_progress += r.in_progress;
    acc[role].pending     += r.pending;
    acc[role].late        += r.late;
    return acc;
  }, {});

  const topPerformers = [...byEmployee]
    .sort((a,b) => (b.completed - a.completed) || (a.late - b.late) || (a.employeeName||"").localeCompare(b.employeeName||""))
    .slice(0, 5);

  return {
    range: { field, from, to },
    totals,
    donut,
    byEmployee,
    lateTop,
    roleTotals: Object.fromEntries(Object.entries(roleBreakdown).map(([k,v])=>[k,v.total])),
    roleBreakdown,
    percentages: {
      completed:  pct(totals.completed, totals.total),
      inProgress: pct(totals.inProgress, totals.total),
      pending:    pct(totals.pending, totals.total),
      late:       pct(totals.late, totals.total),
    },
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

    // ===== theme =====
    const C = {
      headerBlue:  "#1f3fa3",
      headerGreen: "#106a4a",
      grid:        "#e6e8eb",
      textMuted:   "#667085",
      completed:   "#19a974",
      inProgress:  "#357edd",
      pending:     "#ffb700",
      late:        "#e53935",
      roleWorker:  "#6c71c4",
      roleDesigner:"#2aa198",
      tableHeadBg: "#203ea2",
      tableHeadFg: "#ffffff",
      rowAlt:      "#f5f7fb",
      cardBorder:  "#d9dde3",
      cardBg:      "#f9fafb",
      meta:        "#475467",
      barBack:     "#E9EEF5",
      barText:     "#0F172A"
    };

    const doc = new PDFDocument({ margin: 40, size: "A4" });
    const filename = `task-report_${new Date().toISOString().slice(0,16).replace(/[:T]/g,"-")}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    doc.pipe(res);

    // layout + utilities
    const LEFT = 40, RIGHT = LEFT + 495, PAGE_BOTTOM_Y = 800;
    const avgChar = 6;
    const truncateToWidth = (str, widthPx) => {
      const maxChars = Math.max(1, Math.floor(widthPx / avgChar));
      const s = String(str || "");
      return s.length > maxChars ? s.slice(0, maxChars - 1) + "…" : s;
    };
    const ensureSpace = (h) => { if (doc.y + h > PAGE_BOTTOM_Y) doc.addPage(); };

    // drawing helpers
    function card(x, y, w, h, headerColor, title) {
      doc.save()
        .roundedRect(x, y, w, h, 10)
        .lineWidth(0.5).strokeColor(C.cardBorder).stroke()
        .clip()
        .fillColor(C.cardBg).rect(x, y, w, h).fill()
        .restore();
      doc.save().roundedRect(x, y, w, 28, 10).clip().rect(x, y, w, 28).fill(headerColor).restore();
      doc.fillColor("#fff").fontSize(11).text(title, x + 10, y + 8);
      doc.fillColor("#000");
    }
    function metricPill(x, y, w, h, label, value) {
      doc.save().roundedRect(x, y, w, h, 8).lineWidth(0.5).strokeColor(C.cardBorder).stroke()
         .fillColor("#fff").roundedRect(x, y, w, h, 8).fill().restore();
      doc.fontSize(9).fillColor(C.textMuted).text(label, x + 10, y + 8);
      doc.fontSize(16).fillColor("#111").text(String(value), x + 10, y + 22);
    }
    function legendItem(x, y, color, label) {
      doc.save().rect(x, y, 10, 10).fill(color).restore();
      doc.fillColor("#000").fontSize(9).text(label, x + 14, y - 1);
    }
    function sectionHeader(title) {
      doc.fontSize(12).fillColor("#000").text(title, LEFT, undefined, { underline: true, width: 495 });
      doc.moveDown(0.2);
    }
    // Draw a small dot and text (avoids Unicode bullets)
    function dotBullet(x, y, color, text) {
      doc.save().circle(x, y + 4, 3).fill(color).restore();
      doc.fillColor("#000").fontSize(10).text(text, x + 10, y, { width: 470 });
    }
    function miniProgressBar(x, y, w, h, ratio, color, leftLabel) {
      // labels above
      doc.fontSize(9).fillColor(C.barText).text(leftLabel, x, y);
      const pctText = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}% Completed`;
      doc.fontSize(9).fillColor(C.barText).text(pctText, x + w - 110, y, { width: 110, align: "right" });
      // bar background
      const by = y + 12;
      doc.save().roundedRect(x, by, w, h, Math.min(h/2, 6)).fill(C.barBack).restore();
      // fill
      const fillW = Math.round(w * Math.max(0, Math.min(1, ratio)));
      doc.save().roundedRect(x, by, fillW, h, Math.min(h/2, 6)).fill(color).restore();
    }

    // ===== Title & period =====
    doc.fontSize(16).text("Sahitha Printers", LEFT, undefined, { continued: true }).text(" — Task Management Report");
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor(C.textMuted)
       .text(`Generated: ${fmt(new Date())}`)
       .text(`Period (${report.range.field === "dueDate" ? "due date" : "created date"}): ${fmt(report.range.from)}  →  ${fmt(report.range.to)}`)
       .fillColor("#000");
    doc.moveDown(0.5);
    doc.moveTo(LEFT, doc.y).lineTo(RIGHT, doc.y).strokeColor(C.grid).stroke();

    // ===== Summary card (NO PIE) =====
    const cardY = doc.y + 10;
    const cardH = 210;
    card(LEFT, cardY, 495, cardH, C.headerBlue, "Summary Dashboard");

    // KPI pills
    const mY = cardY + 42;
    metricPill(LEFT + 12,          mY, 114, 54, "Completed",   report.donut.completed);
    metricPill(LEFT + 12 + 122,    mY, 114, 54, "In Progress", report.donut.inProgress);
    metricPill(LEFT + 12 + 244,    mY, 114, 54, "Pending",     report.donut.pending);
    metricPill(LEFT + 12 + 366,    mY, 114, 54, "Late",        report.donut.late);

    // Insights
    const insightsX = LEFT + 16;
    const insightsTop = mY + 70;
    doc.fontSize(11).text("Overall Trends & Insights", insightsX, insightsTop, { underline: true, width: 300 });
    doc.fontSize(10)
       .text(`• ${pct(report.donut.completed, report.donut.donutTotal || 1)}% of charted tasks completed.`, insightsX, insightsTop + 18, { width: 460 })
       .text(`• ${report.donut.late} late task(s) (late is not included in the chart).`, insightsX, insightsTop + 34, { width: 460 });

    let ly = insightsTop + 56;
    legendItem(insightsX, ly, C.completed, `Completed (${report.donut.completed})`); ly += 16;
    legendItem(insightsX, ly, C.inProgress, `In Progress (${report.donut.inProgress})`); ly += 16;
    legendItem(insightsX, ly, C.pending, `Pending (${report.donut.pending})`);

    // ===== Role distribution stripe =====
    const roleHdrY = cardY + cardH + 12;
    doc.save().roundedRect(LEFT, roleHdrY, 495, 30, 12).fill(C.headerGreen).restore();
    doc.fillColor("#fff").fontSize(12).text("Task distribution by role", LEFT + 14, roleHdrY + 8);
    doc.fillColor("#000");

    // quick bar chart
    function drawBarChart(x, y, w, h, labels, values, colors) {
      const maxV = Math.max(...values, 1), gap = 16, count = values.length;
      const barW = Math.min(60, (w - gap * (count + 1)) / count);
      let cx = x + gap;
      values.forEach((v, i) => {
        const bh = Math.round((v / maxV) * (h - 30));
        const bx = cx, by = y + (h - bh);
        doc.save().roundedRect(bx, by, barW, bh, 4).fill(colors[i] || "#666").restore();
        doc.fillColor("#000").fontSize(9).text(String(v), bx, by - 12, { width: barW, align: "center" });
        doc.fillColor("#000").fontSize(9).text(labels[i], bx - 6, y + h + 2, { width: barW + 12, align: "center" });
        cx += barW + gap;
      });
      doc.strokeColor(C.grid).lineWidth(0.6).moveTo(x, y + h).lineTo(x + w, y + h).stroke();
    }

    const rb = report.roleBreakdown;
    const rt = { designer: rb.designer?.total || 0, worker: rb.worker?.total || 0 };
    const barLabels = Object.keys(rt);
    const barValues = barLabels.map(k => rt[k]);
    const barColors = barLabels.map(k => (k === "designer" ? C.roleDesigner : C.roleWorker));
    const chartX = LEFT + 16, chartY = roleHdrY + 44;
    drawBarChart(chartX, chartY, 463, 150, barLabels, barValues, barColors);

    // ===== Role Trends & Insights (clean bullets, no emoji) =====
    const shareDesigner = pct(rt.designer, report.totals.total);
    const shareWorker   = pct(rt.worker,   report.totals.total);
    const compRateDesigner = rb.designer?.total ? rb.designer.completed / rb.designer.total : 0;
    const compRateWorker   = rb.worker?.total   ? rb.worker.completed   / rb.worker.total   : 0;

    let infoY = chartY + 170;
    ensureSpace(128);
    doc.fontSize(11).text("Role Trends & Insights", LEFT + 16, infoY, { underline: true });
    infoY += 6;

    dotBullet(LEFT + 16, infoY += 12, C.roleDesigner, `Designers handled ${rt.designer} tasks (${shareDesigner}% of all tasks).`);
    dotBullet(LEFT + 16, infoY += 16, C.roleWorker,   `Workers handled ${rt.worker} tasks (${shareWorker}% of all tasks).`);
    dotBullet(LEFT + 16, infoY += 16, C.completed,    `Designers' completion rate: ${pct(rb.designer?.completed||0, rb.designer?.total||0)}%`);

    // ===== Mini Progress Bars per role (labels above; no overlap) =====
    const barsX = LEFT + 16, barsW = 430, barsH = 10, gapY = 18;
    infoY += 12;
    miniProgressBar(barsX, infoY, barsW, barsH, compRateDesigner, C.roleDesigner, "Designer");
    infoY += barsH + gapY;
    miniProgressBar(barsX, infoY, barsW, barsH, compRateWorker,   C.roleWorker,   "Worker");

    // ===== Employee table =====
    doc.addPage();
    doc.fontSize(14).text("Employee-wise Task Summary", LEFT, 50, { width: 495 });
    doc.moveTo(LEFT, 68).lineTo(RIGHT, 68).strokeColor(C.grid).stroke();

    const cols = [
      { key: "employeeName", label: "Employee",    width: 150 },
      { key: "role",         label: "Role",        width: 65  },
      { key: "total",        label: "Total",       width: 45  },
      { key: "completed",    label: "Completed",   width: 60  },
      { key: "in_progress",  label: "In Progress", width: 75  },
      { key: "pending",      label: "Pending",     width: 55  },
      { key: "late",         label: "Late",        width: 45  },
    ];

    let x = LEFT, y = 74;

    doc.save().rect(LEFT, y, 495, 22).fill(C.tableHeadBg).restore();
    doc.font("Helvetica-Bold").fontSize(10).fillColor(C.tableHeadFg);
    cols.forEach(c => { doc.text(c.label, x + 6, y + 6, { width: c.width - 8 }); x += c.width; });
    doc.fillColor("#000").font("Helvetica");
    y += 22;

    report.byEmployee.forEach((row, idx) => {
      const rowH = 20;
      if (idx % 2 === 1) { doc.save().rect(LEFT, y, 495, rowH).fill(C.rowAlt).restore(); }
      x = LEFT;
      cols.forEach(c => {
        const v = truncateToWidth(row[c.key], c.width - 8);
        doc.text(String(v ?? ""), x + 6, y + 5, { width: c.width - 8 });
        x += c.width;
      });
      y += rowH;
      if (y > 760) { doc.addPage(); y = 50; }
    });

    doc.strokeColor(C.grid).moveTo(LEFT, y + 6).lineTo(RIGHT, y + 6).stroke();
    doc.y = y + 14;

    // ===== Top Performers =====
    sectionHeader("Top Performers");
    report.topPerformers.forEach((r, idx) => {
      const onTimeCompleted = Math.max(0, r.completed - Math.min(r.late, r.completed));
      const onTimePct = r.completed > 0 ? Math.round((onTimeCompleted / r.completed) * 100) : 0;
      doc.font("Helvetica-Bold").fontSize(10)
         .text(`${idx + 1}. ${r.employeeName}`, LEFT, undefined, { width: 495 });
      doc.font("Helvetica").fontSize(10).fillColor(C.meta)
         .text(`Completed ${r.completed}/${r.total} • On-time ${onTimePct}% • Late ${r.late}`, LEFT, undefined, { width: 495 });
      doc.moveDown(0.2).fillColor("#000");
    });

    // ===== Late Tasks =====
    if (report.lateTop.length) {
      sectionHeader("Late Tasks (Top 5)");
      report.lateTop.forEach((r, i) => {
        doc.font("Helvetica-Bold").fontSize(10)
           .text(`${i + 1}. ${r.title}  [${r.type}]`, LEFT, undefined, { width: 495 });
        doc.font("Helvetica").fontSize(10).fillColor(C.meta)
           .text(`${r.employeeName} (${r.role}) • Order ${r.orderId} • Due ${fmt(r.dueDate)}`, LEFT, undefined, { width: 495 });
        doc.moveDown(0.2).fillColor("#000");
      });
    }

    // Footer
    doc.moveDown(1);
    doc.fontSize(9).fillColor(C.textMuted)
       .text("Generated by Owner · For internal use only", LEFT, 800, { align: "center" });

    doc.end();
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
