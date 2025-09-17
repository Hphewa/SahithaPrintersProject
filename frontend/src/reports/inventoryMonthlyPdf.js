// frontend/src/reports/inventoryMonthlyPdf.js
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import dayjs from "dayjs";
import isBetween from "dayjs/plugin/isBetween";
import {
  Chart,
  ArcElement,
  DoughnutController,
  BarElement,
  BarController,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from "chart.js";

dayjs.extend(isBetween);
Chart.register(
  ArcElement,
  DoughnutController,
  BarElement,
  BarController,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);

// ---- brand colors ----
const NAVY = [31, 58, 138];
const SLATE = [100, 116, 139];
const GRAY_BORDER = 230;

const C_RED = "#ef4444";   // critical
const C_AMBER = "#f59e0b"; // low
const C_TEAL = "#10b981";  // at-risk
const C_NAVY = "rgb(31,58,138)";

const LEGEND = {
  legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 10, padding: 14 } },
};

// draw a chart off-screen at high resolution and return PNG
async function chart(type, data, options = {}, w = 1000, h = 500) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  // eslint-disable-next-line no-new
  new Chart(ctx, {
    type,
    data,
    options: {
      responsive: false,
      animation: false,
      layout: { padding: 8 },
      plugins: LEGEND.legend ? LEGEND : {},
      ...options,
    },
  });
  await new Promise((r) => setTimeout(r, 0));
  return c.toDataURL("image/png", 1.0);
}

const pct = (n, d) => (d > 0 ? Math.round((n / d) * 100) : 0);
const maxKey = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1])[0]?.[0] || "";

export async function exportInventoryMonthlyPDF(
  report,
  {
    companyName = "Sahitha Printers",
    companyLine2 = "No. 175, high level Road, Pannipitiya, Sri Lanka • +94 77 782 5703",
  } = {}
) {
  const doc = new jsPDF({ unit: "pt", format: "a4" }); // 595 x 842
  const pageW = doc.internal.pageSize.getWidth();
  const X = 40;
  const CONTENT_W = pageW - X * 2;

  // ===== Header =====
  doc.setFontSize(20);
  doc.setTextColor(0);
  doc.text(companyName, X, 40);

  doc.setFontSize(10);
  doc.setTextColor(...SLATE);
  doc.text(companyLine2, X, 56);

  doc.setTextColor(0);
  doc.setFontSize(12);
  doc.text(`Monthly Summary — ${report.monthLabel}`, X + CONTENT_W, 40, { align: "right" });

  // divider
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(2);
  doc.line(X, 66, X + CONTENT_W, 66);

  // ===== KPI row (cards) =====
  const k = report.kpis || {};
  const kpis = [
    ["Total SKUs", k.totalSkus ?? "—"],
    ["Alerts Opened", k.alertsOpened ?? "—"],
    ["Alerts Resolved", k.alertsResolved ?? "—"],
    ["Avg DoC (est.)", k.avgDaysOfCover != null ? Number(k.avgDaysOfCover).toFixed(1) : "—"],
  ];
  const cardW = (CONTENT_W - 24) / 4; // 3 gaps of 8pt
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

  let y = cardY + 80;

  // ===== Donut card =====
  const sev = report.severityCounts || { critical: 0, low: 0, atRisk: 0 };
  const totalAlerts = (sev.critical || 0) + (sev.low || 0) + (sev.atRisk || 0);
  const biggest = maxKey(sev);

  const donutImg = await chart(
    "doughnut",
    {
      labels: ["Critical", "Low", "At-risk"],
      datasets: [
        {
          data: [sev.critical || 0, sev.low || 0, sev.atRisk || 0],
          backgroundColor: [C_RED, C_AMBER, C_TEAL],
          borderColor: "#ffffff",
          borderWidth: 2,
          hoverOffset: 2,
        },
      ],
    },
    { cutout: "40%", rotation: -90, plugins: LEGEND },
    900,
    420
  );

  doc.setDrawColor(GRAY_BORDER);
  doc.roundedRect(X, y, CONTENT_W, 300, 10, 10);
  doc.setFontSize(12);
  doc.setTextColor(0);
  doc.text("Alerts by Status — Summary", X + 12, y + 20);
  doc.setFontSize(10);
  doc.setTextColor(...SLATE);
  const summaryLine = `Total ${totalAlerts} alerts. Distribution: critical ${pct(
    sev.critical || 0,
    totalAlerts
  )}%, low ${pct(sev.low || 0, totalAlerts)}%, at-risk ${pct((sev.atRisk || 0), totalAlerts)}%. The largest share was ${biggest || "—"}.`;
  doc.text(summaryLine, X + 12, y + 36);

  const donutW = 360, donutH = 220;
  const donutLeft = X + (CONTENT_W - donutW) / 2;
  doc.addImage(donutImg, "PNG", donutLeft, y + 60, donutW, donutH);

  y += 320;

  // ===== Bar: Alerts by category =====
  const cat = report.alertsByCategory || {};
  const catLabels = Object.keys(cat);
  const catValues = Object.values(cat);

  const barImg = await chart(
    "bar",
    {
      labels: catLabels,
      datasets: [
        { label: "Alerts in the month", data: catValues, backgroundColor: C_NAVY, borderRadius: 8, barThickness: 34 },
      ],
    },
    {
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: "rgba(0,0,0,0.06)", lineWidth: 1 } },
        x: { grid: { display: false } },
      },
      plugins: { legend: { display: false } },
    },
    1000,
    420
  );

  doc.setFontSize(12);
  doc.setTextColor(0);
  doc.text("Alerts by Category", X + CONTENT_W / 2, y, { align: "center" });
  doc.addImage(barImg, "PNG", X, y + 12, CONTENT_W, 230);

  // ===== NEW PAGE for Monthly Metrics =====
  doc.addPage();
  y = 72; // nice top margin on page 2

  // ===== Monthly Metrics header (Page 2) =====
  doc.setFillColor(...NAVY);
  doc.setTextColor(255);
  doc.setFontSize(12);
  doc.roundedRect(X, y, CONTENT_W, 24, 6, 6, "F");
  doc.text(`Monthly Metrics — ${report.monthLabel}`, X + 10, y + 16);

  // rollups
  const catSummary = report.categorySummary || [];
  const belowTotal = catSummary.reduce((s, r) => s + (r.below || 0), 0);
  const criticalTotal = catSummary.reduce((s, r) => s + (r.critical || 0), 0);
  const predictedCnt = (report.predictedStockouts || []).length;

  // Inventory table
  autoTable(doc, {
    startY: y + 30,
    head: [["Inventory", "Value"]],
    body: [
      ["Total SKUs", String(k.totalSkus ?? "—")],
      ["Below Min (snapshot)", String(belowTotal)],
      ["Critical (snapshot)", String(criticalTotal)],
      ["Predicted stockouts (< 7 days)", String(predictedCnt)],
    ],
    styles: { fontSize: 9 },
    headStyles: { fillColor: NAVY, textColor: 255 },
    columnStyles: { 1: { halign: "right" } },
    theme: "striped",
    margin: { left: X, right: X },
  });

  // Alerts table
  autoTable(doc, {
    startY: (doc.lastAutoTable?.finalY || y) + 12,
    head: [["Alerts", "Value"]],
    body: [
      ["Opened (this month)", String(k.alertsOpened ?? "—")],
      ["Resolved (this month)", String(k.alertsResolved ?? "—")],
      ["Critical share", `${pct(sev.critical || 0, totalAlerts)}%`],
      ["Low + At-risk share", `${pct((sev.low || 0) + (sev.atRisk || 0), totalAlerts)}%`],
    ],
    styles: { fontSize: 9 },
    headStyles: { fillColor: NAVY, textColor: 255 },
    columnStyles: { 1: { halign: "right" } },
    theme: "striped",
    margin: { left: X, right: X },
  });

  // ===== Detailed tables (continue on page 2) =====
  autoTable(doc, {
    startY: (doc.lastAutoTable?.finalY || y) + 20,
    head: [["Category", "SKUs", "Total Qty", "Below Min", "Critical", "% Below"]],
    body: catSummary.map((r) => [
      r.category, r.skus, r.totalQty, r.below, r.critical,
      r.percentBelow != null ? `${r.percentBelow}%` : "—",
    ]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: NAVY, textColor: 255 },
    theme: "striped",
    margin: { left: X, right: X },
  });

  autoTable(doc, {
    startY: (doc.lastAutoTable?.finalY || y) + 20,
    head: [["ID", "Name", "Category", "UOM", "Qty", "Reorder", "Severity", "Days cover", "Suggested Order"]],
    body: (report.topAtRisk || []).map((r) => [
      r.materialId, r.name, r.category, r.uom, r.quantity, r.reorderLevel,
      String(r.severity || "").toUpperCase(), r.daysOfCover ?? "—", r.reorderQty ?? 0,
    ]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [234, 88, 12], textColor: 255 },
    theme: "striped",
    margin: { left: X, right: X },
  });

  autoTable(doc, {
    startY: (doc.lastAutoTable?.finalY || y) + 20,
    head: [["ID", "Name", "UOM", "Qty", "Days cover", "Suggested Reorder"]],
    body: (report.predictedStockouts || []).map((r) => [
      r.materialId, r.name, r.uom, r.quantity, r.daysOfCover ?? "—", r.reorderQty ?? 0,
    ]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [16, 185, 129], textColor: 255 },
    theme: "striped",
    margin: { left: X, right: X },
  });

  // ===== Footer (both pages) =====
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
