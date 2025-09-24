// Backend/services/mailer.js
const nodemailer = require("nodemailer");

const FROM = process.env.GMAIL_USER;
const TO_DEFAULT = process.env.INVENTORY_MANAGER_EMAIL || "";

if (!FROM) {
  console.warn("[mailer] GMAIL_USER is not set; emails will fail to send.");
}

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

module.exports = { sendLowStockEmail };
