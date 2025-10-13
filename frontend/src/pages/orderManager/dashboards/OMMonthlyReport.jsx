//React hooks (from React) - features provided by the React library.
import { useEffect, useMemo, useRef, useState } from "react";
// smooth SPA navigation, use it to go back to the dashboard
import { Link } from "react-router-dom";
// your own file that wraps API calls
import { getMonthlyReport } from "../../../services/api";
// Recharts components (chart library)
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
} from "recharts";  //popular charting library

//jsPDF – library to create PDFs in the browser (start pages, draw text, lines, images).
import { jsPDF } from "jspdf";
//jspdf-autotable – a plugin that adds nice tables to jsPDF (auto column widths, headers, etc.).
import autoTable from "jspdf-autotable";

/* === Brand / theme (UI-only) === */
const NAVY = [31, 58, 138]; //  RGB numbers [R, G, B] - #1f3a8a
//Used to color bars/slices/lines in Recharts
const COLORS = [
  "#2563eb",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#06b6d4",
  "#a855f7",
  "#64748b",
];
const BG = "#F3F5F8";


// show these statuses in this exact order (even if the count is 0)
const ORDER_STATUS_ORDER = [
  "submitted",
  "confirmed",
  "designing",
  "printing",
  "ready",
  "completed",
  "cancelled",
];


/* === Month helpers === */
//string like "2025-09"
//turns a date into text like "YYYY-MM"
function ymString(d = new Date()) {
  const y = d.getFullYear();  
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

//splits that into { year, month }.
function parseYM(ym) {
  const [y, m] = ym.split("-").map(Number); //// ["2025","10"] → [2025, 10]
  return { year: y, month: m };
}

/* === SVG→PNG for PDF (unchanged logic) === */
//Pixel–millimetre helpers (for PDF images)
//convert millimetres → pixels --- SVG charts to PNG for the PDF
const PX_PER_MM = 96 / 25.4;
const px = (mm) => Math.round(mm * PX_PER_MM);


//Recharts draws charts as SVG - jsPDF is happier if we give it a bitmap image (PNG/JPEG).
function svgToPngDataUrl(svgEl, outWpx, outHpx) {
  return new Promise((resolve, reject) => {
    try {
      const clone = svgEl.cloneNode(true);
      const vb =
        svgEl.getAttribute("viewBox") ||
        `0 0 ${svgEl.width?.baseVal?.value || outWpx} ${
          svgEl.height?.baseVal?.value || outHpx
        }`;
      clone.setAttribute("viewBox", vb);
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      clone.setAttribute("preserveAspectRatio", "xMidYMid meet");
      clone.setAttribute("width", String(outWpx));
      clone.setAttribute("height", String(outHpx));

      const style = document.createElement("style");
      style.textContent = "*{font-family: Helvetica, Arial, sans-serif}";
      clone.insertBefore(style, clone.firstChild);

      const xml = new XMLSerializer().serializeToString(clone);
      const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      //Load that SVG as an Image
      //Canvas is the exact pixel size we asked for
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = outWpx;
          canvas.height = outHpx;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, outWpx, outHpx);
          ctx.drawImage(img, 0, 0, outWpx, outHpx);
          const data = canvas.toDataURL("image/png");
          URL.revokeObjectURL(url);
          resolve(data);
        } catch (e) {
          URL.revokeObjectURL(url);
          reject(e);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("SVG render failed"));
      };
      img.src = url;
    } catch (e) {
      reject(e);
    }
  });
}

/* === narrative for pie - summarizes the pie data into a clean, readable paragraph  === */

function describePie(counts) {
  //Add everything up
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 0;
  //If there’s no data, return a short message
  if (!total) return "No quotations were created this month.";
  //Sort categories by biggest first
  const pairs = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  //Pick the top category
  const [topName, topVal] = pairs[0];
  //Helper to compute percentages
  const pct = (n) => Math.round((n / total) * 100);
  //Build “k v%” parts for each slice
  const parts = pairs.map(([k, v]) => `${k} ${pct(v)}%`);
  const top2 = pairs[1]
    ? `; next was ${pairs[1][0]} (${pct(pairs[1][1])}%)`
    : "";
  return `Total ${total} quotations. Distribution: ${parts.join(
    ", "
  )}. The largest share was ${topName} (${pct(topVal)}%)${top2}.`;
}

export default function OMMonthlyReport() {
  const [ym, setYm] = useState(ymString()); // selected month (text).
  const { year, month } = useMemo(() => parseYM(ym), [ym]); // 
  const [data, setData] = useState(null);  // // report from the backend
  const [loading, setLoading] = useState(true);  // show "Loading..."
  const exportRef = useRef(null);  // lets us find hidden charts in the DOM when creating the PDF.

  //Load data from backend - year or month changes, we call the API getMonthlyReport
  async function load() {
    setLoading(true);
    try {
      const rep = await getMonthlyReport({ year, month });
      setData(rep);
    } catch (e) {
      console.error(e);
      setData(null);
      alert("Failed to load monthly report");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load(); /* eslint-disable-next-line */
  }, [year, month]);

  //Prepare chart data (convert object → array)
  //Recharts wants arrays like [{name:'confirmed', value:5}]
  //useMemos build those arrays when data changes.
const ordersStatus = useMemo(() => {
  const s = data?.orders?.byStatus || {};
  return ORDER_STATUS_ORDER.map((name) => ({
    name,
    value: Number(s[name] || 0), // default 0 if backend omitted it
  }));
}, [data]);


  const quotesStatus = useMemo(() => {
    const s = data?.quotations?.byStatus || {};
    return Object.entries(s).map(([k, v]) => ({ name: k, value: v }));
  }, [data]);

/* === PDF (A4 portrait) — logic preserved === */
//Create the PDF when user clicks “Download PDF”
const onDownloadPdf = async () => {
  try {
    //Wait 150ms so the hidden charts finish rendering.
    await new Promise((r) => setTimeout(r, 150));

    // 🔵 NEW: one timestamp for the whole document
    const generatedAt = new Date();
    const genLabel = generatedAt.toLocaleString("en", {
      dateStyle: "medium",
      timeStyle: "short",
    }); // e.g. "Oct 13, 2025, 10:37 PM"

    //Start an A4, portrait jsPDF; set page width W, margins M, gaps.
    const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4" });
    const W = pdf.internal.pageSize.getWidth();
    const M = 10;
    const GAP = 8;

    // Header
    //Header: logo, shop name, address, “Monthly Summary — {Month Year}”, a divider line.
    const SHOP_NAME = "Sahitha Printers";
    const ADDRESS =
      "No.175, High Level Road, Pannipitiya, Sri Lanka • +94 77 782 5703";
    try {
      const img = new Image();
      // file lives in: frontend/public/sahithLogo.jpg
      img.src = "/sahithLogo.jpg"; // dev & prod (same-origin)
      // or, if your app will be served from a sub-path, use:
      // img.src = process.env.PUBLIC_URL + "/sahithLogo.jpg";
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
      });
      pdf.addImage(img, "JPEG", M, M, 22, 22); // jpg ⇒ use "JPEG"
    } catch {}
    pdf.setTextColor(...NAVY);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(20);
    pdf.text(SHOP_NAME, M + 26, M + 8);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor(55, 65, 81);
    pdf.text(ADDRESS, M + 26, M + 17);
    const label = new Date(year, month - 1, 1).toLocaleString("en", {
      month: "long",
      year: "numeric",
    });
    pdf.setTextColor(17, 24, 39);
    pdf.setFontSize(12);
    pdf.text(`Monthly Summary — ${label}`, W - M, M + 8, { align: "right" });

    // 🔵 NEW: stamp the generated time on page 1 (small gray, right side)
    pdf.setFontSize(9);
    pdf.setTextColor(107, 114, 128); // slate-500
    pdf.text(`Generated on: ${genLabel}`, W - M, M + 20, { align: "right" });

    pdf.setDrawColor(...NAVY);
    pdf.setLineWidth(0.7);
    pdf.line(M, M + 24, W - M, M + 24);

    // KPIs
    //KPIs row: draw 4 small boxes (New Orders, New Quotations, New Customers, Revenue).
    const kpiY = M + 30;
    const kpiBoxW = (W - M * 2 - GAP * 3) / 4;
    const kpiBoxH = 26;
    const kpis = [
      { title: "New Orders", value: String(data?.monthNew?.orders ?? 0) },
      {
        title: "New Quotations",
        value: String(data?.monthNew?.quotations ?? 0),
      },
      {
        title: "New Customers",
        value: String(data?.monthNew?.customers ?? 0),
      },
      {
        title: "Revenue (Completed)",
        value: `Rs. ${(
          data?.orders?.revenueThisMonth || 0
        ).toLocaleString()}`,
      },
    ];
    kpis.forEach((k, i) => {
      const x = M + i * (kpiBoxW + GAP);
      pdf.setDrawColor(229, 231, 235);
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(x, kpiY, kpiBoxW, kpiBoxH, 2, 2, "FD");
      pdf.setTextColor(100, 116, 139);
      pdf.setFontSize(9);
      pdf.text(k.title, x + 3, kpiY + 6);
      pdf.setTextColor(17, 24, 39);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text(k.value, x + 3, kpiY + 14);
      pdf.setFont("helvetica", "normal");
    });

    // Row 1: card with description + pie
    //write a paragraph that explains quotation distribution, then add a pie chart image.
    const row1Y = kpiY + kpiBoxH + GAP;
    const cardPad = 6;
    const cardW = W - 2 * M;
    const cardX = M;

    const qCounts = Object.fromEntries(
      (data?.quotations?.byStatus
        ? Object.entries(data.quotations.byStatus)
        : []
      ).map(([k, v]) => [k, Number(v || 0)])
    );
    const pieDesc = describePie(qCounts);
    const descLines = pdf.splitTextToSize(pieDesc, cardW - cardPad * 2);
    const lineHeight = 5;
    const descHeight = descLines.length * lineHeight;

    const pieSvg =
      exportRef.current.querySelector(
        '[data-export="quotes-status"] svg.recharts-surface'
      ) ||
      exportRef.current.querySelector(
        '[data-chart="quotes-status"] svg.recharts-surface'
      );
    let piePng = null;
    const PIE_W = Math.min(120, cardW - cardPad * 2);
    const PIE_H = 60;
    if (pieSvg) {
      const SCALE = 3;
      piePng = await svgToPngDataUrl(
        pieSvg,
        px(PIE_W) * SCALE,
        px(PIE_H) * SCALE
      );
    }

    const titleH = 8;
    const spacingAfterTitle = 2;
    const spacingBeforePie = 2;
    const cardH =
      cardPad +
      titleH +
      spacingAfterTitle +
      descHeight +
      spacingBeforePie +
      PIE_H +
      cardPad;

    pdf.setDrawColor(229, 231, 235);
    pdf.setFillColor(255, 255, 255);
    pdf.roundedRect(cardX, row1Y, cardW, cardH, 2, 2, "FD");

    pdf.setTextColor(...NAVY);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.text(
      "Quotations by Status — Summary",
      cardX + cardPad,
      row1Y + cardPad + 6
    );

    pdf.setTextColor(17, 24, 39);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    const descY = row1Y + cardPad + titleH + spacingAfterTitle;
    pdf.text(descLines, cardX + cardPad, descY);

    if (piePng) {
      const pieX = cardX + (cardW - PIE_W) / 2;
      const pieY = descY + descHeight + spacingBeforePie;
      pdf.addImage(piePng, "PNG", pieX, pieY, PIE_W, PIE_H);
    }

    // Row 2: big centered bar
    //Row 2 title + bar chart image: “Order process status of the month”, then add the bar chart image (SVG→PNG).
    const row2Y = row1Y + cardH + GAP;
    pdf.setTextColor(17, 24, 39);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.text("Order process status of the month", W / 2, row2Y, {
      align: "center",
    });

    const barSvg =
      exportRef.current.querySelector(
        '[data-export="orders-status"] svg.recharts-surface'
      ) ||
      exportRef.current.querySelector(
        '[data-chart="orders-status"] svg.recharts-surface'
      );
    if (barSvg) {
      const BAR_W = W - 2 * M;
      const BAR_H = 100;
      const SCALE = 3;
      const barPng = await svgToPngDataUrl(
        barSvg,
        px(BAR_W) * SCALE,
        px(BAR_H) * SCALE
      );
      const barY = row2Y + 6;
      pdf.addImage(barPng, "PNG", M, barY, BAR_W, BAR_H);
    }

    // Page 2
    //Page 2: three tables (Customers, Orders, Quotations) using autoTable.
    pdf.addPage();
    pdf.setTextColor(...NAVY);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(14);
    pdf.text(`Monthly Metrics — ${label}`, M, M + 2);

    // 🔵 NEW: stamp the generated time on page 2 header (right side)
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(107, 114, 128); // slate-500
    pdf.text(`Generated on: ${genLabel}`, W - M, M + 2, { align: "right" });

    const totals = data?.totals || {};
    const monthNew = data?.monthNew || {};
    const byStatusOrders = data?.orders?.byStatus || {};
    const byStatusQuotes = data?.quotations?.byStatus || {};
    const byMode = data?.orders?.byDeliveryMode || { pickup: 0, delivery: 0 };
    const completed = Number(data?.orders?.completedThisMonth || 0);
    const revenue = Number(data?.orders?.revenueThisMonth || 0);

    autoTable(pdf, {
      startY: M + 8,
      margin: { left: M, right: M },
      head: [
        [
          {
            content: "Customers",
            styles: { fillColor: NAVY, textColor: 255 },
          },
          {
            content: "Value",
            styles: { fillColor: NAVY, textColor: 255, halign: "right" },
          },
        ],
      ],
      body: [
        ["New Customers (this month)", String(monthNew.customers || 0)],
        ["Total Customers (all time)", String(totals.customers || 0)],
      ],
      theme: "grid",
      styles: { fontSize: 11, cellPadding: 3 },
      headStyles: { fillColor: NAVY, textColor: 255 },
      columnStyles: { 1: { halign: "right" } },
    });

    autoTable(pdf, {
      startY: pdf.lastAutoTable.finalY + 6,
      margin: { left: M, right: M },
      head: [
        [
          { content: "Orders", styles: { fillColor: NAVY, textColor: 255 } },
          {
            content: "Value",
            styles: { fillColor: NAVY, textColor: 255, halign: "right" },
          },
        ],
      ],
      body: [
        ["New Orders (this month)", String(monthNew.orders || 0)],
        ["Pickup (this month)", String(byMode.pickup || 0)],
        ["Delivery (this month)", String(byMode.delivery || 0)],
        ["Orders Completed (this month)", String(completed)],
        ["Revenue (Completed Orders)", `Rs. ${revenue.toLocaleString()}`],
        ...Object.entries(byStatusOrders).map(([k, v]) => [
          `By Status — ${k}`,
          String(v || 0),
        ]),
        ["Total Orders (all time)", String(totals.orders || 0)],
      ],
      theme: "grid",
      styles: { fontSize: 11, cellPadding: 3 },
      headStyles: { fillColor: NAVY, textColor: 255 },
      columnStyles: { 1: { halign: "right" } },
    });

    autoTable(pdf, {
      startY: pdf.lastAutoTable.finalY + 6,
      margin: { left: M, right: M },
      head: [
        [
          {
            content: "Quotations",
            styles: { fillColor: NAVY, textColor: 255 },
          },
          {
            content: "Value",
            styles: { fillColor: NAVY, textColor: 255, halign: "right" },
          },
        ],
      ],
      body: [
        ["New Quotations (this month)", String(monthNew.quotations || 0)],
        ...Object.entries(byStatusQuotes).map(([k, v]) => [
          `By Status — ${k}`,
          String(v || 0),
        ]),
        ["Total Quotations (all time)", String(totals.quotations || 0)],
      ],
      theme: "grid",
      styles: { fontSize: 11, cellPadding: 3 },
      headStyles: { fillColor: NAVY, textColor: 255 },
      columnStyles: { 1: { halign: "right" } },
    });

    //Finally pdf.save("Monthly_Summary_{Month Year}.pdf").
    pdf.save(`Monthly_Summary_${label}.pdf`);
  } catch (err) {
    console.error("[PDF]", err);
    //Any error → show alert.
    alert(`Failed to generate PDF: ${err?.message || err}`);
  }
};


  return (
    <div className="min-h-screen" style={{ background: BG }}>
      {/* Header / toolbar */}
      <div className="max-w-6xl mx-auto px-4 pt-6">
        <div className="rounded-2xl p-5 md:p-6 shadow-sm bg-white flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-800">
              Monthly Summary
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              Charts and KPIs for the selected month.
            </p>
          </div>
    
          <div className="flex items-center gap-2 no-print">
            <input
              type="month"
              value={ym}
              onChange={(e) => setYm(e.target.value)}
              className="border rounded-lg px-3 py-2 text-sm"
            />
            <button
              className="px-3 py-2 rounded-lg text-white text-sm hover:opacity-90"
              style={{ background: "#334155" }}
              onClick={load}
            >
              Refresh
            </button>
            <button
              onClick={onDownloadPdf}
              className="px-3 py-2 rounded-lg text-white text-sm hover:opacity-90"
              style={{ background: "#e11d48" }}
            >
              Download PDF
            </button>
            <Link
              to="/order-manager"
              className="px-3 py-2 rounded-lg text-sm border hover:bg-slate-50"
            >
              ← Dashboard
            </Link>
          </div>
        </div>
      </div>

      {/* Content */}
      {/* Content area we also use for export (ref) */}
      <div
        className="max-w-6xl mx-auto px-4 py-6 space-y-6"
        id="export-root"
        ref={exportRef}
      >
        {loading ? (
          <div className="bg-white rounded-2xl p-6 shadow text-slate-600">
            Loading…
          </div>
        ) : !data ? (
          <div className="bg-white rounded-2xl p-6 shadow text-slate-600">
            No data
          </div>
        ) : (
          <>
            {/* KPIs - key (most important)*/}
            <div className="grid gap-4 md:grid-cols-4">
              <KPI title="New Orders" value={data.monthNew?.orders ?? 0} />
              <KPI
                title="New Quotations"
                value={data.monthNew?.quotations ?? 0}
              />
              <KPI
                title="New Customers"
                value={data.monthNew?.customers ?? 0}
              />
              <KPI
                title="Revenue (Completed)"
                value={`Rs. ${(
                  data.orders?.revenueThisMonth || 0
                ).toLocaleString()}`}
              />
            </div>

            {/* Row 1: Bar + Pie */}
            {/*  2) Row with:
           - Bar chart: Orders by Status (this month)
           - Pie chart: Quotations by Status (this month) */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card title="Orders by Status (this month)">
                <div data-chart="orders-status">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={ordersStatus}>
                      <CartesianGrid strokeDasharray="3 3" />
                     <XAxis dataKey="name" interval={0} angle={-10} textAnchor="end" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="value" name="Orders">
                        {ordersStatus.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card title="Quotations by Status (this month)">
                <div data-chart="quotes-status">
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Tooltip />
                      <Legend />
                      <Pie
                        data={quotesStatus}
                        dataKey="value"
                        nameKey="name"
                        outerRadius={130}
                        label
                      >
                        {quotesStatus.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>

            {/* Row 2: Lines */}
            {/*   3) Row with:
           - Line chart: Orders Created (daily)
           - Line chart: Quotations Created (daily) */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card title="Orders Created (daily)">
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={data.orders?.daily || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="count" name="Orders" />
                  </LineChart>
                </ResponsiveContainer>
              </Card>

              <Card title="Quotations Created (daily)">
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={data.quotations?.daily || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="count" name="Quotations" />
                  </LineChart>
                </ResponsiveContainer>
              </Card>
            </div>

            {/* Totals */}
            {/*   4) Totals row (3 subtle KPI cards) */}
            <div className="grid gap-4 md:grid-cols-3">
              <KPI
                subtle
                title="Total Customers (all time)"
                value={data.totals?.customers ?? 0}
              />
              <KPI
                subtle
                title="Total Orders (all time)"
                value={data.totals?.orders ?? 0}
              />
              <KPI
                subtle
                title="Total Quotations (all time)"
                value={data.totals?.quotations ?? 0}
              />
            </div>

            {/* Hidden export-only fixed charts (unchanged) */}
            {/*  - Off-screen fixed-size PieChart (no animation)
        - Off-screen fixed-size BarChart (no animation)
        (These are the SVGs we snapshot for the PDF.) */}
            <div
              style={{
                position: "absolute",
                left: -10000,
                top: -10000,
                opacity: 0,
                pointerEvents: "none",
              }}
            >
              <div data-export="quotes-status">
                <PieChart width={640} height={360}>
                  <Pie
                    data={quotesStatus}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={40}
                    outerRadius={130}
                    label
                    labelLine={false}
                    isAnimationActive={false}
                  >
                    {quotesStatus.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </div>

              <div data-export="orders-status">
                <BarChart width={640} height={360} data={ordersStatus}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Bar dataKey="value" name="Orders" isAnimationActive={false}>
                    {ordersStatus.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* === Presentational components only (no logic changes) === */
//a small card that shows one Key Performance Indicator number.
function KPI({ title, value, subtle = false }) {
  return (
    <div
      className={`rounded-2xl p-4 ${
        subtle ? "bg-slate-50 border" : "bg-white shadow"
      } transition`}
    >
      <div className="text-xs uppercase tracking-wide text-slate-500">
        {title}
      </div>
      <div className="text-2xl font-semibold mt-1 text-slate-800">{value}</div>
    </div>
  );
}

//a generic container card with a title bar. You put any content inside it (charts, tables, etc.)

function Card({ title, children }) {
  return (
    <div className="bg-white shadow rounded-2xl p-4 md:p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="font-semibold text-slate-800">{title}</div>
      </div>
      {children}
    </div>
  );
}
