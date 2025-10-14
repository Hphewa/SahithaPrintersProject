// Backend/services/mailer.js
const nodemailer = require("nodemailer");

const FROM = process.env.GMAIL_USER;
const TO_DEFAULT = process.env.INVENTORY_MANAGER_EMAIL || "";

if (!FROM) {
  console.warn("[mailer] GMAIL_USER is not set; emails will fail to send.");
}

//Creates a reusable SMTP transporter using Gmail.
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS,
  },
});

/** Small helper: formats a severity label */
function sevLabel(sev) {
  if (sev === "critical") return "CRITICAL";
  if (sev === "low") return "Low";
  if (sev === "at-risk") return "At Risk (predicted)";
  return String(sev || "Unknown");
}

/**
 * Send low-stock email to inventory manager.
 * @param {Object} p
 * @param {string} p.materialId - Mongo _id of RawMaterial (for link)
 * @param {string} p.materialName
 * @param {number} p.qty
 * @param {number} p.min
 * @param {string} p.severity - "low" | "critical" | "at-risk"
 * @param {string} [p.reason] - "threshold" | "predicted" | "manual"
 */
//Declares an async function to send the low-stock alert.

//Accepts details about the material, the current quantity, and who to email.
async function sendLowStockEmail({
  materialId,
  materialName,
  qty,
  min,
  severity,
  reason = "threshold",
  to = TO_DEFAULT,
}) {
  if (!to) {
    console.warn("[mailer] No recipient set. Set INVENTORY_MANAGER_EMAIL in .env");
    return;
  }

  const base = (process.env.FRONTEND_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
  const link = `${base}/inventory/raw-materials/${materialId}`;

  const subject = `Inventory Alert: ${sevLabel(severity)} — ${materialName} (Qty ${qty} / Min ${min})`;
//Defines a styled HTML email body with a CTA button that links straight to the material
  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;line-height:1.5">
      <h2 style="margin:0 0 8px">Inventory Alert</h2>
      <p>The following raw material is at <b>${sevLabel(severity)}</b> level.</p>

      <table cellspacing="0" cellpadding="6" style="border-collapse:collapse;background:#f8fafc">
        <tr>
          <td><b>Material</b></td>
          <td>${materialName}</td>
        </tr>
        <tr>
          <td><b>Current Qty</b></td>
          <td>${qty}</td>
        </tr>
        <tr>
          <td><b>Reorder Level</b></td>
          <td>${min}</td>
        </tr>
        <tr>
          <td><b>Reason</b></td>
          <td>${reason}</td>
        </tr>
      </table>

      <p style="margin-top:12px">
        <a href="${link}" style="background:#0B2A6B;color:#fff;text-decoration:none;padding:8px 12px;border-radius:8px">
          View in Inventory
        </a>
      </p>

      <p style="color:#64748b;font-size:12px;margin-top:16px">
        Sent by Sahitha Printers system · ${new Date().toLocaleString()}
      </p>
    </div>
  `;

  await transporter.sendMail({
    from: `"Sahitha Printers" <${FROM}>`,
    to,
    subject,
    html,
  });
}

//Actually sends the email via Gmail SMTP.
async function sendSupplyOrderPlacedEmail({
  to,                   // supplier email (required)
  supplierName,         // e.g., "Dilan Perera"
  company,              // e.g., "PaperCo Pvt Ltd"
  orderId,              // Mongo _id as string
  materialId,           // e.g., "RM-0012"
  materialName,         // e.g., "A4 80gsm Paper"
  category,             // e.g., "Paper"
  qty,                  // number
  uom,                  // e.g., "ream"
  needDate,             // Date | null
  note,                 // string | ""
  unitHint,             // initialUnitPrice (optional)
}) {
  if (!to) {
    console.warn("[mailer] sendSupplyOrderPlacedEmail: missing recipient");
    return;
  }

  const base = (process.env.FRONTEND_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
  // Supplier portal deep link (you already have this route)
  const link = `${base}/supplier/supply-orders/${orderId}`;

  const subj = `New Supply Order: ${materialName} × ${qty}${uom ? ` ${uom}` : ""}`;

  const niceNeed =
    needDate ? new Date(needDate).toLocaleDateString() : "—";
  const hint = (unitHint != null) ? `LKR ${Number(unitHint).toLocaleString()}${uom ? ` / ${uom}` : ""}` : "—";

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;line-height:1.6">
      <h2 style="margin:0 0 6px;color:#0B2A6B">New Supply Order</h2>
      <p>Hello ${supplierName || "Supplier"}${company ? ` (${company})` : ""},</p>
      <p>An inventory manager has placed a new order. Details below:</p>

      <table cellspacing="0" cellpadding="8" style="border-collapse:collapse;background:#f8fafc;border:1px solid #e5e7eb;border-radius:12px">
        <tr><td><b>Order ID</b></td><td>${orderId}</td></tr>
        <tr><td><b>Material</b></td><td>${materialName} (${materialId})</td></tr>
        <tr><td><b>Category</b></td><td>${category || "—"}</td></tr>
        <tr><td><b>Quantity</b></td><td>${qty}${uom ? ` ${uom}` : ""}</td></tr>
        <tr><td><b>Need By</b></td><td>${niceNeed}</td></tr>
        <tr><td><b>Initial Unit Price (hint)</b></td><td>${hint}</td></tr>
        ${note ? `<tr><td><b>Note</b></td><td>${String(note).replace(/</g,"&lt;")}</td></tr>` : ""}
      </table>

      <p style="margin-top:14px">
        <a href="${link}" style="background:#0B2A6B;color:#fff;text-decoration:none;padding:10px 14px;border-radius:10px">
          View & Confirm Order
        </a>
      </p>

      <p style="color:#64748b;font-size:12px;margin-top:16px">
        Sent by Sahitha Printers system · ${new Date().toLocaleString()}
      </p>
    </div>
  `;

  const opts = {
    from: `"Sahitha Printers" <${FROM}>`,
    to,
    subject: subj,
    html,
  };

  // Optionally cc IM for visibility
  if (TO_DEFAULT) opts.cc = TO_DEFAULT;

  await transporter.sendMail(opts);
}


module.exports = {
  sendLowStockEmail,
  sendSupplyOrderPlacedEmail, // <— export the new function
};
