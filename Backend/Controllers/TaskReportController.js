// Backend/Controllers/TaskReportController.js
const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const Task = require("../Model/Task");

/* ------------------ helpers ------------------ */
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

/* ------------------ data builder ------------------ */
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
        isLate:       { $and: [ { $lt: ["$dueDate", startOfDay()] }, { $ne: ["$status", "done"] } ] },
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

/* ------------------ routes: JSON ------------------ */
exports.getJSON = async (req, res) => {
  try {
    const report = await buildReport(req.query);
    res.json({ generatedAt: new Date(), ...report });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};

/* ------------------ routes: PDF ------------------ */
exports.getPDF = async (req, res) => {
  try {
    const report = await buildReport(req.query);

    /* ===== theme ===== */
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
      barText:     "#0F172A",
      lateHeadBg:  "#c1121f"
    };

    const doc = new PDFDocument({ margin: 40, size: "A4" });
    const filename = `task-report_${new Date().toISOString().slice(0,16).replace(/[:T]/g,"-")}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    doc.pipe(res);

    /* ===== layout utils ===== */
    const PAGE_W = doc.page.width, PAGE_H = doc.page.height;
    const LEFT = doc.page.margins.left, RIGHT = PAGE_W - doc.page.margins.right;
    const CONTENT_W = RIGHT - LEFT;
    const FOOTER_H = 24;
    const avgChar = 6;

    const truncateToWidth = (str, widthPx) => {
      const maxChars = Math.max(1, Math.floor(widthPx / avgChar));
      const s = String(str || "");
      return s.length > maxChars ? s.slice(0, maxChars - 1) + "…" : s;
    };

    function addPageIfNeeded(blockHeight) {
      const bottomSafe = PAGE_H - doc.page.margins.bottom - FOOTER_H - 6;
      if (doc.y + blockHeight > bottomSafe) doc.addPage();
    }
    function sectionHeader(title, extraH = 22) {
      addPageIfNeeded(extraH);
      doc.fontSize(12).fillColor("#000").text(title, LEFT, undefined, { underline: true, width: CONTENT_W });
      doc.moveDown(0.2);
    }

    /* ===== drawing helpers ===== */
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
    function dotBullet(x, y, color, text) {
      doc.save().circle(x, y + 4, 3).fill(color).restore();
      doc.fillColor("#000").fontSize(10).text(text, x + 10, y, { width: CONTENT_W - 20 });
    }
    function miniProgressBar(x, y, w, h, ratio, color, leftLabel) {
      doc.fontSize(9).fillColor(C.barText).text(leftLabel, x, y);
      const pctText = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}% Completed`;
      doc.fontSize(9).fillColor(C.barText).text(pctText, x + w - 110, y, { width: 110, align: "right" });
      const by = y + 12;
      doc.save().roundedRect(x, by, w, h, Math.min(h/2, 6)).fill(C.barBack).restore();
      const fillW = Math.round(w * Math.max(0, Math.min(1, ratio)));
      doc.save().roundedRect(x, by, fillW, h, Math.min(h/2, 6)).fill(color).restore();
    }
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
    function drawHBarList(x, y, w, rowH, rows, colorLeft, colorRight) {
      const pad = 8;
      const max = Math.max(...rows.map(r => r.completed), 1);
      rows.forEach((r, i) => {
        addPageIfNeeded(rowH + 6);
        const yy = y + i * rowH;
        doc.font("Helvetica-Bold").fontSize(10).fillColor("#111")
           .text(`${i + 1}. ${r.employeeName}`, x, yy + 2, { width: w - 120 });
        const info = `Completed ${r.completed}/${r.total} • Late ${r.late}`;
        doc.font("Helvetica").fontSize(9).fillColor(C.meta)
           .text(info, x, yy + 14, { width: w - 120 });

        const barX = x + pad, barY = yy + rowH - 10, barW = w - 2*pad, barH = 8;
        const fillW = Math.round((r.completed / max) * barW);
        const grad = doc.linearGradient(barX, barY, barX + fillW, barY);
        grad.stop(0, "#34d399").stop(1, "#059669");
        doc.save().roundedRect(barX, barY, barW, barH, 4).fill(C.barBack).restore();
        doc.save().roundedRect(barX, barY, fillW, barH, 4).fill(grad).restore();
      });
      return y + rows.length * rowH;
    }

    /* ===== Header with logo + address (ONLY land number) ===== */
    // Try common image files from frontend/public (PNG/JPG are supported by PDFKit)
    const tryPaths = [
      path.resolve(__dirname, "..", "..", "frontend", "public", "sahithLogo.jpg"),
      path.resolve(__dirname, "..", "..", "frontend", "public", "logo192.png"),
      path.resolve(__dirname, "..", "..", "frontend", "public", "logo512.png"),
    ];
    const logoPath = tryPaths.find(p => fs.existsSync(p));

    const titleY = 48;
    const logoSize = 46;
    const leftX = LEFT;

    if (logoPath) {
      doc.image(logoPath, leftX, titleY - 6, { width: logoSize, height: logoSize });
    } else {
      // fallback initials bubble
      doc.save()
        .circle(leftX + logoSize / 2, titleY + logoSize / 2 - 6, logoSize / 2)
        .fill("#1f3fa3")
        .fillColor("#fff")
        .fontSize(16)
        .text("SP", leftX + 6, titleY + 8, { width: logoSize, align: "center" })
        .restore();
    }

    const hdrX = leftX + logoSize + 12;
    doc.font("Helvetica-Bold").fontSize(20).fillColor("#0f1e5a").text("Sahitha Printers", hdrX, titleY - 2);
    doc.font("Helvetica").fontSize(11).fillColor("#1f2d5c")
       .text("Pannipitiya, Sri Lanka", hdrX, titleY + 20)
       .fillColor("#1f2d5c")
       .text("Land: 011 284 1251", hdrX, titleY + 36);

    doc.moveDown(2.2);
    doc.font("Helvetica-Bold").fontSize(13).fillColor("#000").text("Task Management Report", LEFT, titleY + 54);
    doc.font("Helvetica").fontSize(10).fillColor(C.textMuted)
       .text(`Generated: ${fmt(new Date())}`, LEFT, titleY + 70)
       .text(`Period (created date): ${fmt(report.range.from)}  |  ${fmt(report.range.to)}`, LEFT, titleY + 84);
    doc.moveTo(LEFT, titleY + 102).lineTo(RIGHT, titleY + 102).strokeColor(C.grid).stroke();

    doc.y = titleY + 110;

    /* ===== Summary card ===== */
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

    const cardY = doc.y + 8;
    const cardH = 210;
    card(LEFT, cardY, CONTENT_W, cardH, C.headerBlue, "Summary Dashboard");

    const mY = cardY + 42;
    metricPill(LEFT + 12,                mY, 130, 54, "Completed",   report.donut.completed);
    metricPill(LEFT + 12 + 140,          mY, 130, 54, "In Progress", report.donut.inProgress);
    metricPill(LEFT + 12 + 140 * 2,      mY, 130, 54, "Pending",     report.donut.pending);
    metricPill(LEFT + 12 + 140 * 3 - 10, mY, 130, 54, "Late",        report.donut.late);

    const insightsX = LEFT + 16;
    const insightsTop = mY + 70;
    doc.fontSize(11).text("Overall Trends & Insights", insightsX, insightsTop, { underline: true, width: CONTENT_W - 32 });
    doc.fontSize(10)
       .text(`• ${pct(report.donut.completed, report.donut.donutTotal || 1)}% of charted tasks completed.`, insightsX, insightsTop + 18, { width: CONTENT_W - 32 })
       .text(`• ${report.donut.late} late task(s) (late is not included in the chart).`, insightsX, insightsTop + 34, { width: CONTENT_W - 32 });

    let ly = insightsTop + 56;
    legendItem(insightsX, ly, C.completed, `Completed (${report.donut.completed})`); ly += 16;
    legendItem(insightsX, ly, C.inProgress, `In Progress (${report.donut.inProgress})`); ly += 16;
    legendItem(insightsX, ly, C.pending, `Pending (${report.donut.pending})`);

    /* ===== Role distribution ===== */
    const roleHdrY = cardY + cardH + 12;
    addPageIfNeeded(44 + 150 + 20);
    doc.save().roundedRect(LEFT, roleHdrY, CONTENT_W, 30, 12).fill(C.headerGreen).restore();
    doc.fillColor("#fff").fontSize(12).text("Task distribution by role", LEFT + 14, roleHdrY + 8);
    doc.fillColor("#000");

    const rb = report.roleBreakdown;
    const rt = { designer: rb.designer?.total || 0, worker: rb.worker?.total || 0 };
    const barLabels = Object.keys(rt);
    const barValues = barLabels.map(k => rt[k]);
    const barColors = barLabels.map(k => (k === "designer" ? C.roleDesigner : C.roleWorker));

    const CHART_H = 150;
    const GAP_BELOW_CHART = 40;
    const chartX = LEFT + 16, chartY = roleHdrY + 44;
    drawBarChart(chartX, chartY, CONTENT_W - 32, CHART_H, barLabels, barValues, barColors);

    let infoY = chartY + CHART_H + GAP_BELOW_CHART;
    addPageIfNeeded(120);
    doc.fontSize(11).text("Role Trends & Insights", LEFT + 16, infoY, { underline: true });
    const shareDesigner = pct(rt.designer, report.totals.total);
    const shareWorker   = pct(rt.worker,   report.totals.total);
    const compRateDesigner = rb.designer?.total ? rb.designer.completed / rb.designer.total : 0;
    const compRateWorker   = rb.worker?.total   ? rb.worker.completed   / rb.worker.total   : 0;

    infoY += 6;
    dotBullet(LEFT + 16, infoY += 12, C.roleDesigner, `Designers handled ${rt.designer} tasks (${shareDesigner}% of all tasks).`);
    dotBullet(LEFT + 16, infoY += 16, C.roleWorker,   `Workers handled ${rt.worker} tasks (${shareWorker}% of all tasks).`);
    dotBullet(LEFT + 16, infoY += 16, C.completed,    `Designers' completion rate: ${pct(rb.designer?.completed||0, rb.designer?.total||0)}%.`);
    infoY += 12;
    miniProgressBar(LEFT + 16, infoY, CONTENT_W - 60, 10, compRateDesigner, C.roleDesigner, "Designer");
    infoY += 28;
    miniProgressBar(LEFT + 16, infoY, CONTENT_W - 60, 10, compRateWorker,   C.roleWorker,   "Worker");

    /* ===== Employee table ===== */
    doc.addPage();
    doc.fontSize(14).text("Employee-wise Task Summary", LEFT, 50, { width: CONTENT_W });
    doc.moveTo(LEFT, 68).lineTo(RIGHT, 68).strokeColor(C.grid).stroke();

    const cols = [
      { key: "employeeName", label: "Employee",    width: 160 },
      { key: "role",         label: "Role",        width: 70  },
      { key: "total",        label: "Total",       width: 48  },
      { key: "completed",    label: "Completed",   width: 72  },
      { key: "in_progress",  label: "In Progress", width: 82  },
      { key: "pending",      label: "Pending",     width: 62  },
      { key: "late",         label: "Late",        width: 48  },
    ];

    let x = LEFT, y = 74;
    const headerH = 22, rowH = 20;

    doc.save().rect(LEFT, y, CONTENT_W, headerH).fill(C.tableHeadBg).restore();
    doc.font("Helvetica-Bold").fontSize(10).fillColor(C.tableHeadFg);
    cols.forEach(c => { doc.text(c.label, x + 6, y + 6, { width: c.width - 8 }); x += c.width; });
    doc.fillColor("#000").font("Helvetica");
    y += headerH;

    report.byEmployee.forEach((row, idx) => {
      if (y + rowH > PAGE_H - doc.page.margins.bottom - FOOTER_H) {
        doc.addPage();
        x = LEFT; y = 50;
        doc.fontSize(14).text("Employee-wise Task Summary (cont.)", LEFT, y, { width: CONTENT_W });
        y += 18;
        doc.save().rect(LEFT, y, CONTENT_W, headerH).fill(C.tableHeadBg).restore();
        doc.font("Helvetica-Bold").fontSize(10).fillColor(C.tableHeadFg);
        cols.forEach(c => { doc.text(c.label, x + 6, y + 6, { width: c.width - 8 }); x += c.width; });
        doc.fillColor("#000").font("Helvetica");
        y += headerH;
      }
      if (idx % 2 === 1) { doc.save().rect(LEFT, y, CONTENT_W, rowH).fill(C.rowAlt).restore(); }
      x = LEFT;
      cols.forEach(c => {
        const v = truncateToWidth(row[c.key], c.width - 8);
        doc.text(String(v ?? ""), x + 6, y + 5, { width: c.width - 8 });
        x += c.width;
      });
      y += rowH;
    });

    doc.strokeColor(C.grid).moveTo(LEFT, y + 6).lineTo(RIGHT, y + 6).stroke();
    doc.y = y + 14;

    /* ===== Top Performers ===== */
    sectionHeader("Top Performers");
    const afterBarsY = drawHBarList(LEFT, doc.y, CONTENT_W, 36, report.topPerformers, "#34d399", "#059669");
    doc.y = afterBarsY + 10;

    /* ===== Late Tasks (Top 5) ===== */
    if ((report.lateTop || []).length) {
      sectionHeader("Late Tasks (Top 5)");

      const L = [
        { key: "title",        label: "Task",     width: Math.floor(CONTENT_W * 0.38) },
        { key: "type",         label: "Type",     width: Math.floor(CONTENT_W * 0.16) },
        { key: "employeeName", label: "Employee", width: Math.floor(CONTENT_W * 0.22) },
        { key: "dueDate",      label: "Due",      width: Math.floor(CONTENT_W * 0.24) },
      ];
      const wSum = L.reduce((s, c) => s + c.width, 0);
      L[L.length - 1].width += (CONTENT_W - wSum);

      const rowH2 = 24, headH2 = 22;
      let lx = LEFT, ly2 = doc.y;

      addPageIfNeeded(headH2 + rowH2 * (report.lateTop.length + 1));
      doc.save().rect(LEFT, ly2, CONTENT_W, headH2).fill(C.lateHeadBg).restore();
      doc.font("Helvetica-Bold").fontSize(10).fillColor("#fff");
      L.forEach(c => { doc.text(c.label, lx + 8, ly2 + 6, { width: c.width - 12 }); lx += c.width; });
      doc.fillColor("#000").font("Helvetica");
      ly2 += headH2;

      report.lateTop.forEach((row, idx) => {
        if (ly2 + rowH2 > PAGE_H - doc.page.margins.bottom - FOOTER_H) {
          doc.addPage();
          lx = LEFT; ly2 = 50;
          doc.fontSize(14).text("Late Tasks (Top 5) — continued", LEFT, ly2, { width: CONTENT_W });
          ly2 += 18;
          doc.save().rect(LEFT, ly2, CONTENT_W, headH2).fill(C.lateHeadBg).restore();
          doc.font("Helvetica-Bold").fontSize(10).fillColor("#fff");
          L.forEach(c => { doc.text(c.label, lx + 8, ly2 + 6, { width: c.width - 12 }); lx += c.width; });
          doc.fillColor("#000").font("Helvetica");
          ly2 += headH2;
        }

        if (idx % 2 === 1) { doc.save().rect(LEFT, ly2, CONTENT_W, rowH2).fill(C.rowAlt).restore(); }

        lx = LEFT;
        L.forEach(c => {
          let val = row[c.key];
          if (c.key === "dueDate") {
            val = fmt(val);
            doc.fontSize(10).text(val, lx + 8, ly2 + 6, { width: c.width - 12, align: "right" });
          } else {
            const txt = truncateToWidth(val, c.width - 12);
            doc.fontSize(10).text(String(txt ?? ""), lx + 8, ly2 + 6, { width: c.width - 12 });
          }
          lx += c.width;
        });

        ly2 += rowH2;
      });

      doc.y = ly2 + 6;
    }

    /* ===== Footer ===== */
    const footerY = Math.min(PAGE_H - doc.page.margins.bottom, doc.y + 20);
    doc.fontSize(9).fillColor(C.textMuted)
       .text("Generated by Owner · For internal use only", LEFT, footerY, { width: CONTENT_W, align: "center" });

    doc.end();
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
};
