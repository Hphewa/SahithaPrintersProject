// frontend/src/reports/inventoryMonthlyPdf.js
//Take the already-fetched monthly report object (from your backend) and generate a printable PDF that mirrors the key insights in your React page
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";//fast tables in your PDF.
import dayjs from "dayjs";
import isBetween from "dayjs/plugin/isBetween";
import {
  Chart,
  BarElement, BarController,
  CategoryScale, LinearScale,
  Tooltip, Legend, Title,
} from "chart.js"; //Pull only the Chart.js modules you need for a bar chart rendered off-screen.

dayjs.extend(isBetween);
Chart.register(BarElement, BarController, CategoryScale, LinearScale, Tooltip, Legend, Title);

// ---- brand colors ----
const NAVY = [11, 42, 107];      // #0B2A6B
const SLATE = [100, 116, 139];   // slate-500
const GRAY_BORDER = 230;

const C_NAVY = "rgb(11,42,107)";
const C_INDIGO = "rgb(99,102,241)";
const C_RED = "#ef4444";         // highlight "CRITICAL"

// --- table header palette (lighter than section pill for hierarchy)
const TABLE_HEAD_BG = [226, 232, 240]; // slate-200-ish
const TABLE_HEAD_TXT = NAVY;           // navy text

// convenience styles
const tableHeadStyles = { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TXT, fontStyle: "bold" };
const tableStyles = { fontSize: 9 };

const LEGEND = { legend: { display: false } };

/* --- helper to load an image from /public as a data URL --- */
//Tries to load a logo (e.g., /sahithLogo.jpg from your public folder).
function loadImageAsDataURL(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = reject;
    img.src = src;
  });
}

// draw a chart off-screen and return PNG
//Create a hidden canvas to draw the chart (not shown in the UI).
async function chart(type, data, options = {}, w = 980, h = 300) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");

  // gradient for bars
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, C_NAVY);
  grad.addColorStop(1, C_INDIGO);
//Clone the dataset and, for any dataset that asks for useGradient, inject the gradient.
  const patched = JSON.parse(JSON.stringify(data));
  if (patched?.datasets?.length) {
    patched.datasets = patched.datasets.map(ds =>
      ds.useGradient ? { ...ds, backgroundColor: grad } : ds
    );
  }

  // eslint-disable-next-line no-new
  new Chart(ctx, {
    type,
    data: patched,
    options: {
      responsive: false,
      animation: false,
      layout: { padding: 8 },
      plugins: LEGEND,
      ...options,
    },
  });

  await new Promise((r) => setTimeout(r, 0));
  return c.toDataURL("image/png", 1.0);
}

// helper: section title bar
function sectionTitle(doc, x, y, w, text, fill = NAVY) {
  doc.setFillColor(...fill);
  doc.setTextColor(255);
  doc.setFontSize(11);
  doc.roundedRect(x, y, w, 24, 6, 6, "F");
  doc.text(text, x + 10, y + 16);
  return y + 24; // next Y start
}

export async function exportInventoryMonthlyPDF(
  report,
  {
    companyName = "Sahitha Printers",
    // ✅ corrected address:
    companyLine2 = "No: 175, High Level Road, Pannipitiya, Sri Lanka",
  } = {}
) {
  const doc = new jsPDF({ unit: "pt", format: "a4" }); // 595 x 842
  const pageW = doc.internal.pageSize.getWidth();
  const X = 40;
  const CONTENT_W = pageW - X * 2;

  /* ============ Header ============ */
  // draw logo (left), then shift text start so it never overlaps
  let textX = X;                          // default if logo not available
  const LOGO_W = 32;                      // visual size for logo
  const LOGO_H = 32;
  const LOGO_Y = 18;                      // vertically centers with title text
  const GAP = 10;                         // space between logo and text

  try {
    const logoUrl = `${process.env.PUBLIC_URL || ""}/sahithLogo.jpg`;
    const logoData = await loadImageAsDataURL(logoUrl);
    doc.addImage(logoData, "PNG", X, LOGO_Y - (LOGO_H - 20) / 2, LOGO_W, LOGO_H);
    textX = X + LOGO_W + GAP;             // shift text start to the right of logo
  } catch (e) {
    // If the logo can't load, continue without it.
    console.warn("Logo not added:", e);
  }

  doc.setFontSize(20);
  doc.setTextColor(0);
  doc.text(companyName, textX, 40);

  doc.setFontSize(10);
  doc.setTextColor(...SLATE);
  doc.text(companyLine2, textX, 56);

  doc.setTextColor(0);
  doc.setFontSize(12);
  doc.text(`Monthly Summary — ${report.monthLabel}`, X + CONTENT_W, 40, { align: "right" });

  doc.setDrawColor(...NAVY);
  doc.setLineWidth(2);
  doc.line(X, 66, X + CONTENT_W, 66);

  /* ============ KPI row (3 cards) ============ */
  const k = report.kpis || {};
  const kpis = [
    ["Total SKUs", k.totalSkus ?? "—"],
    ["Alerts Opened", k.alertsOpened ?? "—"],
    ["Alerts Resolved", k.alertsResolved ?? "—"],
  ];
  const cardW = (CONTENT_W - 16) / 3; // 2 gaps of 8pt
  const cardY = 78;
  for (let i = 0; i < kpis.length; i++) {
    const [label, val] = kpis[i];
    const left = X + i * (cardW + 8);
    doc.setDrawColor(GRAY_BORDER);
    doc.roundedRect(left, cardY, cardW, 60, 8, 8);
    doc.setFontSize(10);
    doc.setTextColor(...SLATE);
    doc.text(label, left + 10, cardY + 18);
    doc.setFontSize(16);
    doc.setTextColor(0);
    doc.text(String(val), left + 10, cardY + 42);
  }

  /* ============ PAGE 1 content ============ */
  let y = cardY + 80;

  // Alerts by Category (compact)
  const cat = report.alertsByCategory || {};
  const catLabels = Object.keys(cat);
  const catValues = Object.values(cat);

  const barImg = await chart(
    "bar",
    {
      labels: catLabels,
      datasets: [{
        label: "Alerts in the month",
        data: catValues,
        useGradient: true,
        borderRadius: 12,
        barThickness: 32,
      }],
    },
    {
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: "rgba(0,0,0,0.06)", lineWidth: 1 } },
        x: { grid: { display: false } },
      },
    },
    960,
    300
  );

  doc.setFontSize(12);
  doc.setTextColor(0);
  doc.text("Alerts by Category", X + CONTENT_W / 2, y, { align: "center" });
  doc.addImage(barImg, "PNG", X, y + 10, CONTENT_W, 180);
  y += 10 + 180 + 16;

  // Inventory Overview (table) — light header
  y = sectionTitle(doc, X, y, CONTENT_W, "Inventory Overview", NAVY);
  const catSummary = report.categorySummary || [];
  const belowTotal = catSummary.reduce((s, r) => s + (r.below || 0), 0);
  const criticalTotal = catSummary.reduce((s, r) => s + (r.critical || 0), 0);
  const predictedCnt = (report.predictedStockouts || []).length;

  autoTable(doc, {
    startY: y + 12,
    head: [["Metric", "Value"]],
    body: [
      ["Total SKUs", String(k.totalSkus ?? "—")],
      ["Below Min (snapshot)", String(belowTotal)],
      ["Critical (snapshot)", String(criticalTotal)],
      ["Predicted stockouts (< 7 days)", String(predictedCnt)],
    ],
    styles: tableStyles,
    headStyles: tableHeadStyles,
    columnStyles: { 1: { halign: "right" } },
    theme: "striped",
    margin: { left: X, right: X },
  });
  y = (doc.lastAutoTable?.finalY || y) + 16;

  // Category Snapshot (table) — light header
  y = sectionTitle(doc, X, y, CONTENT_W, "Category Snapshot", NAVY);
  autoTable(doc, {
    startY: y + 12,
    head: [["Category", "SKUs", "Total Qty", "Below Min", "Critical", "% Below"]],
    body: catSummary.map((r) => [
      r.category, r.skus, r.totalQty, r.below, r.critical,
      r.percentBelow != null ? `${r.percentBelow}%` : "—",
    ]),
    styles: tableStyles,
    headStyles: tableHeadStyles,
    theme: "striped",
    margin: { left: X, right: X },
  });

  /* ============ PAGE 2 content ============ */
  doc.addPage();
  y = 72;

  // Current Raw Material Quantities — light header, red for CRITICAL
  y = sectionTitle(doc, X, y, CONTENT_W, "Current Raw Material Quantities", NAVY);
  autoTable(doc, {
    startY: y + 12,
    head: [["ID", "Name", "Category", "UOM", "Qty", "Reorder", "Severity"]],
    body: (report.materialsSnapshot || []).map((m) => [
      m.materialId, m.name, m.category, m.uom, m.quantity, m.reorderLevel, String(m.severity || "").toUpperCase(),
    ]),
    styles: tableStyles,
    headStyles: tableHeadStyles,
    columnStyles: { 4: { halign: "right" }, 5: { halign: "right" } },
    theme: "striped",
    margin: { left: X, right: X },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 6) {
        const val = String(data.cell.text || "").toUpperCase();
        if (val.includes("CRITICAL")) data.cell.styles.textColor = C_RED;
      }
    },
  });
  y = (doc.lastAutoTable?.finalY || y) + 20;

  // Top At-Risk Items — light header
  y = sectionTitle(doc, X, y, CONTENT_W, "Top At-Risk Items", NAVY);
  autoTable(doc, {
    startY: y + 12,
    head: [["ID", "Name", "Category", "UOM", "Qty", "Reorder", "Severity", "Days cover", "Suggested Order"]],
    body: (report.topAtRisk || []).map((r) => [
      r.materialId, r.name, r.category, r.uom, r.quantity, r.reorderLevel,
      String(r.severity || "").toUpperCase(), r.daysOfCover ?? "—", r.reorderQty ?? 0,
    ]),
    styles: tableStyles,
    headStyles: tableHeadStyles,
    theme: "striped",
    margin: { left: X, right: X },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 6) {
        const val = String(data.cell.text || "").toUpperCase();
        if (val.includes("CRITICAL")) data.cell.styles.textColor = C_RED;
      }
    },
  });
  y = (doc.lastAutoTable?.finalY || y) + 20;

  // Predicted Stockouts (Next 7 Days) — light header
  y = sectionTitle(doc, X, y, CONTENT_W, "Predicted Stockouts (Next 7 Days)", NAVY);
  autoTable(doc, {
    startY: y + 12,
    head: [["ID", "Name", "UOM", "Qty", "Days cover", "Suggested Reorder"]],
    body: (report.predictedStockouts || []).map((r) => [
      r.materialId, r.name, r.uom, r.quantity, r.daysOfCover ?? "—", r.reorderQty ?? 0,
    ]),
    styles: tableStyles,
    headStyles: tableHeadStyles,
    theme: "striped",
    margin: { left: X, right: X },
  });

  /* ============ Footer ============ */
  const pages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(`Generated ${dayjs().format("YYYY-MM-DD HH:mm")} · Page ${i}/${pages}`, X, 828);
  }

  const safeMonth = String(report.monthLabel || "").replace(/[\\/]/g, "-");
  doc.save(`Inventory-Monthly-${safeMonth}.pdf`);
}
