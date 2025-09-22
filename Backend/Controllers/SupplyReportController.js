// Backend/Controllers/SupplyReportController.js
const puppeteer = require("puppeteer");
const SupplyOrder = require("../Model/SupplyOrder");

// ADD: for embedding logo in the PDF header
const path = require("path");
const fs = require("fs");
const LOGO_PATH = path.resolve(__dirname, "../../frontend/public/sahithlogo.jpg"); // <-- your file
function getLogoDataURI() {
  try {
    const buf = fs.readFileSync(LOGO_PATH);
    const base64 = buf.toString("base64");
    // change "jpeg" to "png" if your file is .png
    return `data:image/jpeg;base64,${base64}`;
  } catch {
    return null; // no logo, continue gracefully
  }
}

/* ---------------- helpers ---------------- */
function monthRange(year, month) {
  const y = Number(year), m = Number(month);
  return { start: new Date(y, m - 1, 1), end: new Date(y, m, 1) };
}
function asCurrencyLKR(n) {
  try { return new Intl.NumberFormat("en-LK",{style:"currency",currency:"LKR"}).format(n||0); }
  catch { return `LKR ${Number(n||0).toLocaleString()}`; }
}
const fmtDate     = (d) => (d ? new Date(d).toISOString().slice(0,10) : "-");
const fmtDateTime = (d) => (d ? new Date(d).toISOString().slice(0,16).replace("T"," ") : "-");

/* -------------- data aggregation -------------- */
async function aggregateMonthly({ start, end }) {
  const appendix = await SupplyOrder.aggregate([
    { $match: { createdAt: { $gte: start, $lt: end } } },
    { $lookup: {
        from: "suppliers", localField: "supplier", foreignField: "_id", as: "supplierDoc",
        pipeline: [{ $project: { name: 1, company_name: 1 } }],
      } },
    { $lookup: {
        from: "rawmaterials", localField: "material", foreignField: "_id", as: "materialDoc",
        pipeline: [{ $project: { name: 1, category: 1, materialId: 1, uom: 1 } }],
      } },
    { $addFields: { supplier: { $first: "$supplierDoc" }, material: { $first: "$materialDoc" } } },
    { $project: { supplierDoc: 0, materialDoc: 0 } },
    { $sort: { createdAt: 1 } },
  ]);

  const statusCounts = appendix.reduce((a,r)=> (a[r.status]=(a[r.status]||0)+1,a), {});
  const spendAgg = appendix.filter(r=>r.unitPrice!=null)
    .reduce((s,r)=> s+(r.quantity||0)*(r.unitPrice||0), 0);

  const leadTimes = appendix.map(r=>{
    const endTs = r.deliveredAt || r.receivedAt;
    if (!r.confirmedAt || !endTs) return null;
    const d = (new Date(endTs)-new Date(r.confirmedAt))/(1000*60*60*24);
    return d>=0?d:null;
  }).filter(Boolean);
  const avgLead = leadTimes.length ? (leadTimes.reduce((a,b)=>a+b,0)/leadTimes.length) : 0;

  const onTimeDen = appendix.filter(r=>r.deliveredAt && r.supplierEtaDate).length;
  const onTimeNum = appendix.filter(r=>r.deliveredAt && r.supplierEtaDate &&
    new Date(r.deliveredAt)<=new Date(r.supplierEtaDate)).length;
  const onTimePct = onTimeDen ? Math.round(onTimeNum*100/onTimeDen) : 0;

  // supplier
  const bySupplierMap = new Map();
  for (const r of appendix) {
    const key = String(r.supplier?._id || r.supplier);
    if (!bySupplierMap.has(key)) bySupplierMap.set(key,{
      supplierId:key,name:r.supplier?.name||"",company_name:r.supplier?.company_name||"",
      orders:0,spendLKR:0,leadTimes:[],onTimeDen:0,onTimeNum:0,
      payments:{advanceVerified:0,finalVerified:0,unverified:0}
    });
    const s = bySupplierMap.get(key);
    s.orders++;
    if (r.unitPrice!=null) s.spendLKR += (r.unitPrice||0)*(r.quantity||0);
    const endTs = r.deliveredAt || r.receivedAt;
    if (r.confirmedAt && endTs) {
      const d = (new Date(endTs)-new Date(r.confirmedAt))/(1000*60*60*24);
      if (d>=0) s.leadTimes.push(d);
    }
    if (r.deliveredAt && r.supplierEtaDate) { s.onTimeDen++; if (new Date(r.deliveredAt) <= new Date(r.supplierEtaDate)) s.onTimeNum++; }
    const adv=r.advancePayment, fin=r.finalPayment;
    if (adv?.amount && adv?.verified===true) s.payments.advanceVerified++;
    if (fin?.amount && fin?.verified===true) s.payments.finalVerified++;
    if ((adv?.amount && adv?.verified===false)||(fin?.amount && fin?.verified===false)) s.payments.unverified++;
  }
  const bySupplier = [...bySupplierMap.values()].map(s=>({
    ...s,
    avgLeadTimeDays: s.leadTimes.length ? (s.leadTimes.reduce((a,b)=>a+b,0)/s.leadTimes.length) : 0,
    onTimeRatePct: s.onTimeDen ? Math.round(s.onTimeNum*100/s.onTimeDen) : 0
  })).sort((a,b)=>b.spendLKR-a.spendLKR);

  // category + top materials
  const byCategoryMap = new Map(), byMaterial = [];
  appendix.forEach(r=>{
    const cat=r.material?.category||"Uncategorized";
    const ce = byCategoryMap.get(cat) || { category:cat, orders:0, qty:0, spendLKR:0 };
    ce.orders++; ce.qty += Number(r.quantity||0);
    if (r.unitPrice!=null) ce.spendLKR += (r.unitPrice||0)*(r.quantity||0);
    byCategoryMap.set(cat, ce);
    byMaterial.push({
      materialId:r.material?._id||r.material, name:r.material?.name||"",
      qty:Number(r.quantity||0),
      spendLKR: r.unitPrice!=null ? (r.unitPrice||0)*(r.quantity||0) : 0
    });
  });
  const byCategory = [...byCategoryMap.values()].sort((a,b)=>b.spendLKR-a.spendLKR);
  const topMaterials = [...byMaterial.reduce((acc,r)=>{
    const k=String(r.materialId); if(!acc.has(k)) acc.set(k,{materialId:k,name:r.name,qty:0,spendLKR:0});
    const it=acc.get(k); it.qty+=r.qty; it.spendLKR+=r.spendLKR; return acc;
  }, new Map()).values()].sort((a,b)=>b.spendLKR-a.spendLKR).slice(0,10);

  // exceptions
  const lateDeliveries = appendix.filter(r=>r.deliveredAt&&r.supplierEtaDate&&new Date(r.deliveredAt)>new Date(r.supplierEtaDate))
    .map(r=>({ soId:String(r._id), supplier:r.supplier?.name||"", material:r.material?.name||"",
      eta:r.supplierEtaDate, deliveredAt:r.deliveredAt,
      delayDays: Math.round((new Date(r.deliveredAt)-new Date(r.supplierEtaDate))/(1000*60*60*24)) }));
  const openOrders = appendix.filter(r=>r.status!=="received")
    .map(r=>({ soId:String(r._id), status:r.status, qty:r.quantity, supplier:r.supplier?.name||"", material:r.material?.name||"" }));
  const unverifiedPayments = appendix.filter(r=>
    (r.advancePayment?.amount && r.advancePayment?.verified===false) ||
    (r.finalPayment?.amount && r.finalPayment?.verified===false)
  ).map(r=>({
    soId:String(r._id),
    kind:(r.finalPayment?.amount && r.finalPayment?.verified===false) ? "final" : "advance",
    amount:(r.finalPayment?.amount && r.finalPayment?.verified===false) ? r.finalPayment.amount : r.advancePayment.amount,
    supplier:r.supplier?.name||""
  }));

  return {
    kpis: {
      orders: {
        total: appendix.length,
        pending: statusCounts.pending||0, confirmed: statusCounts.confirmed||0,
        delivered: statusCounts.delivered||0, received: statusCounts.received||0,
        cancelled: statusCounts.cancelled||0,
      },
      spendLKR: spendAgg,
      avgLeadTimeDays: Number(avgLead.toFixed(2)),
      onTimeRatePct: onTimePct,
      pendingAtMonthEnd: appendix.filter(r=>r.status!=="received").length,
    },
    bySupplier, byCategory, topMaterials,
    exceptions: { lateDeliveries, openOrders, unverifiedPayments },
    appendix,
  };
}

/* -------------- HTML builder (kept INSIDE this controller) -------------- */
function buildHtml({ year, month, start, end, generatedAt, data, logoDataUri }) {
  const rs = (n) => asCurrencyLKR(n);

  const supplierRows = data.bySupplier.map((s,i)=>`
    <tr class="${i%2?'zebra':''}">
      <td><b>${s.name||"-"}</b> <span class="muted">${s.company_name||""}</span></td>
      <td class="right">${s.orders}</td>
      <td class="right">${rs(s.spendLKR)}</td>
      <td class="right">${s.avgLeadTimeDays.toFixed(2)}</td>
      <td class="right">${s.onTimeRatePct}%</td>
      <td class="nowrap">Adv ✓ ${s.payments.advanceVerified} · Final ✓ ${s.payments.finalVerified} · Unverified ${s.payments.unverified}</td>
    </tr>`).join("");

  const catRows = data.byCategory.map((c,i)=>`
    <tr class="${i%2?'zebra':''}">
      <td>${c.category}</td><td class="right">${c.orders}</td><td class="right">${c.qty}</td><td class="right">${rs(c.spendLKR)}</td>
    </tr>`).join("");

  const matRows = data.topMaterials.map((m,i)=>`
    <tr class="${i%2?'zebra':''}">
      <td>${m.name||"-"}</td><td class="right">${m.qty}</td><td class="right">${rs(m.spendLKR)}</td>
    </tr>`).join("");

  const lateRows = data.exceptions.lateDeliveries.map((e,i)=>`
    <tr class="${i%2?'zebra':''}">
      <td><span class="pill warn">Late</span></td><td>${e.soId}</td><td>${e.supplier}</td><td>${e.material}</td>
      <td>ETA ${fmtDate(e.eta)}, Delivered ${fmtDate(e.deliveredAt)}, +${e.delayDays}d</td>
    </tr>`).join("");

  const openRows = data.exceptions.openOrders.map((e,i)=>`
    <tr class="${i%2?'zebra':''}">
      <td><span class="pill bad">Open</span></td><td>${e.soId}</td><td>${e.supplier}</td><td>${e.material}</td>
      <td>Status <b>${e.status}</b> · Qty ${e.qty}</td>
    </tr>`).join("");

  const payRows = data.exceptions.unverifiedPayments.map((e,i)=>`
    <tr class="${i%2?'zebra':''}">
      <td><span class="pill warn">Payment</span></td><td>${e.soId}</td><td>${e.supplier}</td><td>—</td>
      <td>${e.kind} not verified • ${rs(e.amount)}</td>
    </tr>`).join("");

  const appendixRows = data.appendix.map((r,i)=>`
    <tr class="${i%2?'zebra':''}">
      <td>${String(r._id)}</td>
      <td>${r.material?.name||"-"}</td>
      <td>${r.supplier?.name||"-"}</td>
      <td class="right">${r.quantity}</td>
      <td class="right">${r.unitPrice!=null ? rs(r.unitPrice) : "-"}</td>
      <td class="right">${r.unitPrice!=null ? rs((r.unitPrice||0)*(r.quantity||0)) : "-"}</td>
      <td>${r.status}</td>
      <td>${fmtDate(r.supplierEtaDate)}</td>
      <td>${fmtDateTime(r.confirmedAt)}</td>
      <td>${fmtDateTime(r.deliveredAt)}</td>
      <td>${fmtDateTime(r.receivedAt)}</td>
      <td>${r.advancePayment?.amount ? (r.advancePayment.verified ? "Yes" : "No") : "-"}</td>
      <td>${r.finalPayment?.amount ? (r.finalPayment.verified ? "Yes" : "No") : "-"}</td>
    </tr>`).join("");

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Monthly Supply Order Summary</title>
<style>
  *{box-sizing:border-box}
  body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:10mm}
  h1{margin:0 0 6px 0;font-size:20px}
  h2{margin:16px 0 8px 0;font-size:15px}
  .muted{color:#64748b}
  .row{display:flex;gap:12px}.col{flex:1}
  .kpi{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px}
  .kpi .label{font-size:10px;color:#64748b}.kpi .val{font-weight:700;font-size:16px;margin-top:4px}
  .chipline{border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px}
  .nowrap{white-space:nowrap}
  table{border-collapse:collapse;width:100%;font-size:12px}
  th,td{border:1px solid #e5e7eb;padding:6px 8px;vertical-align:top}
  th{background:#f1f5f9;text-align:left}
  tr.zebra td{background:#fafafa}
  .right{text-align:right}
  .pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px}
  .pill.ok{background:#dcfce7;color:#166534}.pill.warn{background:#fef9c3;color:#92400e}.pill.bad{background:#fee2e2;color:#991b1b}
  .pagebreak{page-break-before:always}
  footer{position:fixed;bottom:6mm;left:10mm;right:10mm;font-size:10px;color:#94a3b8}
</style>
</head>
<body>

<header style="display:flex;align-items:center;gap:12px;margin-bottom:6px;">
  ${logoDataUri ? `<img src="${logoDataUri}" style="height:42px;width:auto;object-fit:contain;" />` : ""}
  <div>
    <h1>Sahitha Printers — Monthly Supply Order Summary</h1>
    <div class="muted">
      Period: ${year}-${String(month).padStart(2,"0")} ·
      Data window: ${fmtDate(start)} → ${fmtDate(end)} ·
      Generated: ${new Date(generatedAt).toLocaleString()}
    </div>
  </div>
</header>

<h2>Executive Snapshot</h2>
<div class="row">
  <div class="col kpi"><div class="label">Total Orders</div><div class="val">${data.kpis.orders.total}</div></div>
  <div class="col kpi"><div class="label">Spend</div><div class="val">${asCurrencyLKR(data.kpis.spendLKR)}</div></div>
  <div class="col kpi"><div class="label">Avg Lead (days)</div><div class="val">${data.kpis.avgLeadTimeDays}</div></div>
  <div class="col kpi"><div class="label">On-time %</div><div class="val">${data.kpis.onTimeRatePct}%</div></div>
  <div class="col kpi"><div class="label">Pending @ month end</div><div class="val">${data.kpis.pendingAtMonthEnd}</div></div>
</div>

<div class="chipline" style="margin-top:10px;">
  <b>By Status</b> —
  pending <b>${data.kpis.orders.pending}</b> ·
  confirmed <b>${data.kpis.orders.confirmed}</b> ·
  delivered <b>${data.kpis.orders.delivered}</b> ·
  received <b>${data.kpis.orders.received}</b> ·
  cancelled <b>${data.kpis.orders.cancelled}</b>
</div>

<h2>Supplier Performance</h2>
<table>
  <thead><tr><th>Supplier</th><th class="right">Orders</th><th class="right">Spend (LKR)</th><th class="right">Avg Lead (d)</th><th class="right">On-time %</th><th>Payments</th></tr></thead>
  <tbody>${supplierRows}</tbody>
</table>

<h2 style="margin-top:14px;">Spend by Category</h2>
<table>
  <thead><tr><th>Category</th><th class="right">Orders</th><th class="right">Qty (sum)</th><th class="right">Spend (LKR)</th></tr></thead>
  <tbody>${catRows}</tbody>
</table>

<h2 style="margin-top:14px;">Top Materials (by Spend)</h2>
<table>
  <thead><tr><th>Material</th><th class="right">Qty</th><th class="right">Spend (LKR)</th></tr></thead>
  <tbody>${matRows}</tbody>
</table>

<h2 style="margin-top:14px;">Exceptions & Risks</h2>
<table>
  <thead><tr><th>Type</th><th>SO</th><th>Supplier</th><th>Material</th><th>Info</th></tr></thead>
  <tbody>${lateRows}${openRows}${payRows}</tbody>
</table>

<div class="pagebreak"></div>
<h2>Appendix — Order Lines</h2>
<table>
  <thead>
    <tr>
      <th>SO-ID</th><th>Material</th><th>Supplier</th>
      <th class="right">Qty</th><th class="right">Unit</th><th class="right">Total</th>
      <th>Status</th><th>ETA</th><th>Confirmed</th><th>Delivered</th><th>Received</th>
      <th>Adv (✓?)</th><th>Final (✓?)</th>
    </tr>
  </thead>
  <tbody>${appendixRows}</tbody>
</table>

<footer>
  Sahitha Printers • Monthly Supply Orders • Period ${year}-${String(month).padStart(2,"0")}
</footer>
</body>
</html>`;
}

/* ---------------- controller ---------------- */
exports.monthly = async (req, res) => {
  try {
    const now = new Date();
    const year  = Number(req.query.year  || now.getFullYear());
    const month = Number(req.query.month || now.getMonth() + 1);
    const { start, end } = monthRange(year, month);
    const format = (req.query.format || "json").toLowerCase();

    const data = await aggregateMonthly({ start, end });

    if (format === "json") {
      return res.json({ period:{year,month,start,end,generatedAt:new Date()}, ...data });
    }

    const html = buildHtml({ year, month, start, end, generatedAt: new Date(), data, logoDataUri: getLogoDataURI() });

    const browser = await puppeteer.launch({ headless: "new", args: ["--no-sandbox","--disable-setuid-sandbox"] });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });

    // Force exactly TWO pages: page 1 (all sections), page 2 (Appendix)
    const pdfBuf = await page.pdf({
      format: "A3",                // larger sheet
      scale: 0.9,                  // small scale so page 1 content fits
      printBackground: true,
      margin: { top: "10mm", right: "8mm", bottom: "12mm", left: "8mm" },
      displayHeaderFooter: true,
      headerTemplate: `<div></div>`,
      footerTemplate: `
        <div style="font-size:9px;color:#94a3b8;width:100%;padding:0 10mm;display:flex;justify-content:flex-end;">
          Page <span class="pageNumber"></span>/<span class="totalPages"></span>
        </div>`,
    });

    await browser.close();

    const fname = `SupplyMonthly_${year}-${String(month).padStart(2,"0")}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fname}"`);
    res.send(pdfBuf);
  } catch (err) {
    console.error("Supply monthly report error:", err);
    res.status(500).json({ message: err.message });
  }
};
