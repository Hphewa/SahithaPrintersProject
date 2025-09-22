// frontend/src/utils/DeliveryReport.js
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/** ========== BRAND & COMMON ========== **/
const BRAND_HEX = "#0B2A6B";             // Sahitha blue
const BRAND = { r: 11, g: 42, b: 107 };  // RGB for jsPDF
const LAND_LINE = "011 284 1251";
const ADDRESS_LINE = "Pannipitiya, Sri Lanka";
const LOGO_PATH = "/favicon.ico";        // from frontend/public

let _logoDataUrl = null;                 // cache after first load

function hexToRgb(hex) {
  const n = hex.replace("#", "");
  const b = parseInt(n.length === 3 ? n.split("").map(s => s + s).join("") : n, 16);
  return { r: (b >> 16) & 255, g: (b >> 8) & 255, b: b & 255 };
}

/** Load / cache favicon as DataURL for jsPDF */
async function loadLogoDataURL() {
  if (_logoDataUrl) return _logoDataUrl;
  try {
    const res = await fetch(LOGO_PATH, { cache: "force-cache" });
    const blob = await res.blob();
    const reader = new FileReader();
    const p = new Promise((resolve, reject) => {
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
    });
    reader.readAsDataURL(blob);
    _logoDataUrl = await p;
  } catch {
    _logoDataUrl = null; // fallback to no logo
  }
  return _logoDataUrl;
}

/** ---------- helpers ---------- **/
function fmtNow() {
  const d = new Date();
  const date = d.toLocaleDateString();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return `${date} ${time}`;
}
function fmtDate(d) {
  if (!d) return "-";
  try { return new Date(d).toLocaleDateString(); } catch { return "-"; }
}
function fmtDateTime(d) {
  if (!d) return "-";
  try {
    const x = new Date(d);
    const date = x.toLocaleDateString();
    const time = x.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return `${date} ${time}`;
  } catch {
    return "-";
  }
}

function isOverdue(row, today = new Date()) {
  if (!row?.deliveryDate) return false;
  if (["delivered", "cancelled"].includes(row?.status)) return false;
  const due = new Date(row.deliveryDate);
  due.setHours(0, 0, 0, 0);
  const t = new Date(today);
  t.setHours(0, 0, 0, 0);
  return due < t;
}

const IN_PROGRESS_SET = new Set([
  "assigned_to_rider",
  "dispatched",
  "out_for_delivery",
  "arriving_soon",
  "at_location",
  "attempted",
  "delayed",
]);

/** Build summary from current rows (after any UI filters). */
function computeStats(rows) {
  const total = rows.length;
  let delivered = 0;
  let pending = 0; // pending_dispatch
  let cancelled = 0;
  let inProgress = 0;
  let overdue = 0;

  for (const r of rows) {
    const status = r?.status || "";
    if (status === "delivered") delivered++;
    else if (status === "pending_dispatch") pending++;
    else if (status === "cancelled") cancelled++;
    else if (IN_PROGRESS_SET.has(status)) inProgress++;

    if (isOverdue(r)) overdue++;
  }

  const deliveredPct = total ? ((delivered / total) * 100).toFixed(1) : "0.0";

  return { total, delivered, deliveredPct, pending, inProgress, overdue, cancelled };
}

/** Draw a colored metric card (rounded rect + title + value + optional subtext) */
function drawCard(doc, { x, y, w = 60, h = 24, bg, title, value, sub }) {
  doc.setDrawColor(255, 255, 255);
  doc.setFillColor(bg.r, bg.g, bg.b);
  doc.roundedRect(x, y, w, h, 3, 3, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text(title, x + 5, y + 8);

  doc.setFontSize(16);
  doc.text(String(value), x + 5, y + 18);

  if (sub) {
    doc.setFontSize(10);
    doc.text(String(sub), x + w - 5, y + 18, { align: "right" });
  }
}

/** Aggregate daily trend: counts per deliveryDate for Delivered / Cancelled */
function buildDailyTrend(rows) {
  const map = new Map(); // dateStr -> { delivered, cancelled, total }
  for (const r of rows) {
    const d = r?.deliveryDate ? new Date(r.deliveryDate) : null;
    if (!d || Number.isNaN(d.getTime())) continue;
    const key = d.toLocaleDateString(); // locale-friendly label
    if (!map.has(key)) map.set(key, { delivered: 0, cancelled: 0, total: 0 });
    const m = map.get(key);
    m.total++;
    if (r.status === "delivered") m.delivered++;
    if (r.status === "cancelled") m.cancelled++;
  }
  // sort by date ascending using Date parsing fallback
  const entries = Array.from(map.entries()).sort((a, b) => {
    const ad = new Date(a[0]); const bd = new Date(b[0]);
    return ad - bd;
  });
  return entries.map(([label, v]) => ({ label, ...v }));
}

/** Aggregate cancel reasons */
function buildCancelReasons(rows) {
  const byReason = new Map(); // reason -> count
  for (const r of rows) {
    if (r.status !== "cancelled") continue;
    const reason =
      r.cancelReason ||
      r.cancel_reason ||
      r.cancelNote ||
      r.cancel_note ||
      "Unspecified";
    byReason.set(reason, (byReason.get(reason) || 0) + 1);
  }
  return Array.from(byReason.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);
}

/** Minimal bar chart (Delivered vs Cancelled per day) drawn with jsPDF primitives */
function drawTrendChart(doc, daily, x, y, chartW, chartH) {
  // Colors
  const GREEN = { r: 16, g: 185, b: 129 };
  const GRAY = { r: 107, g: 114, b: 128 };

  // Determine max for scaling
  const maxVal = Math.max(
    1,
    ...daily.map((d) => Math.max(d.delivered, d.cancelled, d.total))
  );

  // Axis
  const leftPad = 10; // y-axis pad
  const bottomPad = 12; // x-labels
  const plotX = x + leftPad;
  const plotY = y;
  const plotW = chartW - leftPad;
  const plotH = chartH - bottomPad;

  // Frame
  doc.setDrawColor(220, 220, 220);
  doc.rect(plotX, plotY, plotW, plotH);

  // Bars (side-by-side per day: delivered then cancelled)
  const groupCount = daily.length || 1;
  const groupGap = 4;
  const barWidth = Math.max(4, (plotW - groupGap * (groupCount + 1)) / (groupCount * 2));

  let cx = plotX + groupGap;

  for (const d of daily) {
    const hDelivered = (d.delivered / maxVal) * (plotH - 2);
    const hCancelled = (d.cancelled / maxVal) * (plotH - 2);

    // Delivered (green)
    doc.setFillColor(GREEN.r, GREEN.g, GREEN.b);
    doc.rect(cx, plotY + plotH - hDelivered, barWidth, hDelivered, "F");

    // Cancelled (gray), with small gap between the two bars
    const bar2x = cx + barWidth + 2;
    doc.setFillColor(GRAY.r, GRAY.g, GRAY.b);
    doc.rect(bar2x, plotY + plotH - hCancelled, barWidth, hCancelled, "F");

    // Label
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(8);
    const labelX = cx + barWidth; // center-ish between two bars
    doc.text(d.label, labelX, plotY + plotH + 6, { align: "center" });

    cx = bar2x + barWidth + groupGap;
  }

  // Legend
  doc.setFontSize(9);
  // green square
  doc.setFillColor(GREEN.r, GREEN.g, GREEN.b);
  doc.rect(plotX + 2, plotY - 6, 4, 4, "F");
  doc.setTextColor(0, 0, 0);
  doc.text("Delivered", plotX + 8, plotY - 3);
  // gray square
  doc.setFillColor(GRAY.r, GRAY.g, GRAY.b);
  doc.rect(plotX + 40, plotY - 6, 4, 4, "F");
  doc.text("Cancelled", plotX + 46, plotY - 3);
}

/** Footer (contact + page numbers) */
function addFooterAndPageNumbers(doc) {
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    // contact line
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.text(
      `Sahitha Printers • Land: ${LAND_LINE} • ${ADDRESS_LINE}`,
      14,
      287
    );
    // page number
    const label = `Page ${i} of ${pageCount}`;
    doc.text(label, 200, 287, { align: "right" });
  }
}

/**
 * Draw the header EXACTLY like the screenshot:
 *  - Circle logo
 *  - "Sahitha Printers" (navy) + address + landline
 *  - Bold report title line
 *  - "Generated: …" line
 *  - "Period (created date): from | to" line
 */
async function drawBrandedHeader(doc, { margin, from, to, dateRangeText, reportTitle, periodLabel }) {
  const top = 14;

  // Logo (if available)
  const logo = await loadLogoDataURL();
  if (logo) {
    try {
      // Let jsPDF auto-detect image format from data URL by not passing type
      // Slightly larger like the screenshot
      doc.addImage(logo, margin, top - 2, 14, 14);
    } catch {
      // ignore if addImage fails; proceed without logo
    }
  }

  // Brand name in navy
  const brandRgb = hexToRgb(BRAND_HEX);
  doc.setTextColor(brandRgb.r, brandRgb.g, brandRgb.b);
  doc.setFont(undefined, "bold");
  doc.setFontSize(18);
  doc.text("Sahitha Printers", margin + 18, top + 5);

  // Address + landline (regular)
  doc.setFont(undefined, "normal");
  doc.setFontSize(11);
  doc.setTextColor(40, 40, 40);
  doc.text(ADDRESS_LINE, margin + 18, top + 11);
  doc.text(`Land: ${LAND_LINE}`, margin + 18, top + 16);

  // Divider
  doc.setDrawColor(220, 224, 230);
  doc.setLineWidth(0.45);
  doc.line(margin, top + 22, 210 - margin, top + 22);

  // Title + meta (exact text style lines)
  const metaTop = top + 30;

  // Bold title (e.g., "Task Management Report" or "Delivery Orders Report")
  doc.setTextColor(0, 0, 0);
  doc.setFont(undefined, "bold");
  doc.setFontSize(13);
  doc.text(reportTitle || "Delivery Orders Report", margin, metaTop);

  // "Generated: …"
  doc.setFont(undefined, "normal");
  doc.setFontSize(11);
  doc.text(`Generated: ${fmtNow()}`, margin, metaTop + 7);

  // Period line — prefer explicit from/to, fallback to dateRangeText
  const label = periodLabel || "Period";
  const periodText =
    from || to
      ? `${label}: ${fmtDateTime(from)}  |  ${fmtDateTime(to)}`
      : (dateRangeText ? `${label}: ${dateRangeText}` : `${label}: —`);
  doc.text(periodText, margin, metaTop + 14);

  // Subtle divider under header block (like screenshot spacing)
  doc.setDrawColor(230, 232, 236);
  doc.setLineWidth(0.4);
  doc.line(margin, metaTop + 18, 210 - margin, metaTop + 18);

  return metaTop + 22; // next content Y
}

/** Main PDF generator (ASYNC to load logo once) */
export async function generateDeliveryReport({
  rows,
  dateRangeText,
  from,
  to,
  reportTitle,     // optional; e.g. "Task Management Report"
  periodLabel,     // optional; e.g. "Period (created date)"
}) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 14;

  // ---------- Header (branded) ----------
  const startY = await drawBrandedHeader(doc, {
    margin,
    from,
    to,
    dateRangeText,
    reportTitle,
    periodLabel,
  });

  // compute stats
  const s = computeStats(rows);

  // ---------- Cards (colored boxes) ----------
  const COLORS = {
    total: { r: 45, g: 55, b: 72 },         // slate-ish
    delivered: { r: 16, g: 185, b: 129 },   // green
    progress: { r: 59, g: 130, b: 246 },    // blue
    pending: { r: 245, g: 158, b: 11 },     // amber
    overdue: { r: 239, g: 68, b: 68 },      // red
    cancel: { r: 107, g: 114, b: 128 },     // gray
  };

  let y = startY + 4;
  const w = 60, h = 24, gap = 6;
  let x = margin;

  drawCard(doc, { x, y, w, h, bg: COLORS.total, title: "Total Deliveries", value: s.total });
  x += w + gap;
  drawCard(doc, {
    x, y, w, h,
    bg: COLORS.delivered,
    title: "Delivered",
    value: s.delivered,
    sub: `${s.deliveredPct}%`,
  });
  x += w + gap;
  drawCard(doc, { x, y, w, h, bg: COLORS.progress, title: "In Progress", value: s.inProgress });

  x = margin;
  y += h + gap;
  drawCard(doc, { x, y, w, h, bg: COLORS.pending, title: "Pending Dispatch", value: s.pending });
  x += w + gap;
  drawCard(doc, { x, y, w, h, bg: COLORS.overdue, title: "Overdue", value: s.overdue });
  x += w + gap;
  drawCard(doc, { x, y, w, h, bg: COLORS.cancel, title: "Cancelled", value: s.cancelled });

  // ---------- Daily Trend Chart ----------
  let sectionTop = y + h + 12;
  doc.setFontSize(13);
  doc.setTextColor(0, 0, 0);
  doc.setFont(undefined, "bold");
  doc.text("Daily Trend (Delivered vs Cancelled)", margin, sectionTop);
  doc.setFont(undefined, "normal");

  const daily = buildDailyTrend(rows);
  drawTrendChart(doc, daily, margin, sectionTop + 8, 182, 60);

  // ---------- Cancel Reasons Breakdown ----------
  sectionTop += 8 + 60 + 14; // after chart + gap
  doc.setFontSize(13);
  doc.setFont(undefined, "bold");
  doc.text("Cancelled Deliveries — Reason Breakdown", margin, sectionTop);
  doc.setFont(undefined, "normal");

  const reasons = buildCancelReasons(rows);
  const reasonRows = reasons.length
    ? reasons.map((r) => [r.reason, String(r.count)])
    : [["(No cancellations in range)", "0"]];

  autoTable(doc, {
    startY: sectionTop + 4,
    head: [["Reason", "Count"]],
    body: reasonRows,
    styles: { fontSize: 10, cellPadding: 2 },
    headStyles: { fillColor: [243, 244, 246], textColor: [0, 0, 0] },
    columnStyles: {
      0: { cellWidth: 140 },
      1: { halign: "right" },
    },
    // Avoid accidental trailing blank page by keeping a small bottom margin
    margin: { left: margin, right: margin, bottom: 16 },
  });

  // ---------- Footer + Page numbers ----------
  addFooterAndPageNumbers(doc);

  // Save
  doc.save((reportTitle || "Delivery_Orders_Report") + ".pdf");
}
