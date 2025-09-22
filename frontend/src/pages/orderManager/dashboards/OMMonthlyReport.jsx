import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getMonthlyReport } from "../../../services/api";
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

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

/* === Brand / theme (UI-only) === */
const NAVY = [31, 58, 138]; // #1f3a8a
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

/* === Month helpers === */
//string like "2025-09"
function ymString(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

//splits that into { year, month }.
function parseYM(ym) {
  const [y, m] = ym.split("-").map(Number);
  return { year: y, month: m };
}

/* === SVG→PNG for PDF (unchanged logic) === */
const PX_PER_MM = 96 / 25.4;
const px = (mm) => Math.round(mm * PX_PER_MM);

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

/* === narrative for pie (unchanged logic) === */
function describePie(counts) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 0;
  if (!total) return "No quotations were created this month.";
  const pairs = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const [topName, topVal] = pairs[0];
  const pct = (n) => Math.round((n / total) * 100);
  const parts = pairs.map(([k, v]) => `${k} ${pct(v)}%`);
  const top2 = pairs[1]
    ? `; next was ${pairs[1][0]} (${pct(pairs[1][1])}%)`
    : "";
  return `Total ${total} quotations. Distribution: ${parts.join(
    ", "
  )}. The largest share was ${topName} (${pct(topVal)}%)${top2}.`;
}

export default function OMMonthlyReport() {
  const [ym, setYm] = useState(ymString());
  const { year, month } = useMemo(() => parseYM(ym), [ym]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const exportRef = useRef(null);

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

  const ordersStatus = useMemo(() => {
    const s = data?.orders?.byStatus || {};
    return Object.entries(s).map(([k, v]) => ({ name: k, value: v }));
  }, [data]);

  const quotesStatus = useMemo(() => {
    const s = data?.quotations?.byStatus || {};
    return Object.entries(s).map(([k, v]) => ({ name: k, value: v }));
  }, [data]);

  /* === PDF (A4 portrait) — logic preserved === */
  const onDownloadPdf = async () => {
    try {
      await new Promise((r) => setTimeout(r, 150));

      const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4" });
      const W = pdf.internal.pageSize.getWidth();
      const M = 10;
      const GAP = 8;

      // Header
      const SHOP_NAME = "Sahitha Printers";
      const ADDRESS =
        "No. 123, Main Street, Maharagama, Sri Lanka • +94 77 000 0000";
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
      pdf.setDrawColor(...NAVY);
      pdf.setLineWidth(0.7);
      pdf.line(M, M + 24, W - M, M + 24);

      // KPIs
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
      pdf.addPage();
      pdf.setTextColor(...NAVY);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14);
      pdf.text(`Monthly Metrics — ${label}`, M, M + 2);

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

      pdf.save(`Monthly_Summary_${label}.pdf`);
    } catch (err) {
      console.error("[PDF]", err);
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
            {/* KPIs */}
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
            <div className="grid gap-6 lg:grid-cols-2">
              <Card title="Orders by Status (this month)">
                <div data-chart="orders-status">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={ordersStatus}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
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
