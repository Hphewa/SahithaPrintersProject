// frontend/src/pages/worker/TaskDetailsModal.jsx
import { useEffect, useState } from "react";
import { getCurrentUser } from "../../services/api";

/* -------- palette -------- */
const NAVY  = "#0B2A6B";
const SOFT  = "#F3F5F8";
const WHITE = "#FFFFFF";

/* -------- helpers -------- */
function pick(obj, keys, fallback = "") { for (const k of keys) if (obj?.[k]) return obj[k]; return fallback; }
function prodName(o) { const q = o?.quotationId; const p = q?.productId || q?.product; return pick(p, ["name","productName"], "-"); }
function sizeLabel(o) { const s = o?.quotationId?.sizeId; if (!s) return "-"; return s?.label || s?.name || `${s?.width||""}x${s?.height||""}`.replace(/^x$/,"-"); }
function colorMode(o) { return pick(o?.quotationId, ["colorMode","color_mode"], "-"); }
function sides(o) { return String(pick(o?.quotationId, ["sides"], "-")); }
function designFile(o) { const q = o?.quotationId; const f = pick(q, ["designFile","design_file","designUrl","design_url"], ""); return f || ""; }
function fmtDate(d) { if (!d) return "-"; const x = new Date(d); return Number.isNaN(x.getTime()) ? "-" : x.toLocaleDateString(); }
function digits(x) { return (String(x||"").replace(/\D/g,"") || ""); }
function customerPhone(o) { const c = o?.customerId || o?.orderId?.customerId; return digits(pick(c, ["phone_number","phone","mobile","contact","tel"], "")); }
function shopPhone() { return process.env.REACT_APP_SHOP_WHATSAPP || "9477XXXXXXX"; }
function wa(num, text) { return `https://wa.me/${num}?text=${encodeURIComponent(text||"")}`; }

/* -------- tiny atoms (inline styles) -------- */
const overlay = {
  position: "fixed", inset: 0, background: "rgba(11,42,107,0.20)",
  display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000
};
const box = {
  width: "min(760px, 92vw)", background: WHITE, borderRadius: 16,
  border: `1px solid ${SOFT}`, boxShadow: "0 24px 80px rgba(11,42,107,0.18)",
  overflow: "hidden"
};
const header = { padding: "16px 18px", background: SOFT, borderBottom: `1px solid ${SOFT}` };
const title = { margin: 0, color: NAVY, fontWeight: 800, fontSize: 18 };
const sub = { color: NAVY, opacity: 0.7, fontSize: 12, marginTop: 4 };

const content = { padding: 18, color: NAVY };
const grid = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 };
const label = { fontSize: 12, color: NAVY, opacity: 0.7 };
const value = { fontWeight: 700, color: NAVY };

const chip = {
  display: "inline-flex", alignItems: "center", height: 26, padding: "0 10px",
  borderRadius: 999, background: SOFT, color: NAVY, fontWeight: 800, fontSize: 12
};

const btn = {
  height: 36, padding: "0 14px", borderRadius: 999,
  border: `1px solid ${NAVY}`, background: WHITE, color: NAVY, fontWeight: 800,
  cursor: "pointer"
};
const btnPrimary = { ...btn, background: NAVY, color: WHITE };
const footer = { padding: 16, borderTop: `1px solid ${SOFT}`, background: WHITE, display: "flex", justifyContent: "flex-end", gap: 8 };

const inputBase = {
  width: "100%", minHeight: 96, borderRadius: 12, border: `1px solid ${NAVY}`,
  padding: 12, outline: "none", color: NAVY, background: WHITE, fontWeight: 600
};
const link = { color: NAVY, fontWeight: 800, textDecoration: "underline" };

export default function TaskDetailsModal({ open, task, onClose, onStatusChange, onSaveRemarks }) {
  const u = getCurrentUser();
  const [remarks, setRemarks] = useState(task?.remarks || "");

  const o = task?.orderId || null;
  const c = o?.customerId || null;

  useEffect(() => { setRemarks(task?.remarks || ""); }, [task?._id]);

  if (!open || !task) return null;

  const file = designFile(o);
  const custPhone = customerPhone(o);
  const hello = `Hello, this is ${u?.name || "the designer"} from Sahitha Printers about your order ${o?.orderNo || ""}.`;

  return (
    <div style={overlay}>
      <div style={box}>
        {/* Header */}
        <div style={header}>
          <h3 style={title}>{task.title}</h3>
          <div style={sub}>Order: {o?.orderNo || "-"}</div>
        </div>

        {/* Body */}
        <div style={content}>
          <div style={grid}>
            <div>
              <div><span style={label}>Product</span><div style={value}>{prodName(o)}</div></div>
              <div><span style={label}>Size</span><div style={value}>{sizeLabel(o)}</div></div>
              <div><span style={label}>Color / Sides</span><div style={value}>{colorMode(o)} / {sides(o)}</div></div>
              <div><span style={label}>Quantity</span><div style={value}>{o?.quantity ?? "-"}</div></div>
            </div>
            <div>
              <div><span style={label}>Due</span><div style={value}>{fmtDate(task.dueDate)}</div></div>
              <div><span style={label}>Status</span><div style={value}><span style={chip}>{task.status}</span></div></div>
              <div><span style={label}>Customer</span><div style={value}>{c?.name || c?.first_name || "-"}</div></div>
              <div><span style={label}>Phone</span><div style={value}>{c?.phone_number || "-"}</div></div>
              <div><span style={label}>Delivery</span><div style={value}>{o?.deliveryMode || "-"}</div></div>
              {file && (
                <div style={{ marginTop: 6 }}>
                  <span style={label}>Design file</span>{" "}
                  <a style={link} href={file} target="_blank" rel="noreferrer">Open</a>
                </div>
              )}
            </div>
          </div>

          {/* Quick actions */}
          <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
            {custPhone && (
              <a style={btn} href={wa(custPhone, hello)} target="_blank" rel="noreferrer">WhatsApp Customer</a>
            )}
            <a
              style={btn}
              href={wa(shopPhone(), `Hi, I'm the designer for order ${o?.orderNo || ""}.`)}
              target="_blank"
              rel="noreferrer"
            >
              Shop WhatsApp
            </a>
          </div>

          {/* Note box */}
          <div style={{ marginTop: 16 }}>
            <div style={label}>Message / note to owner</div>
            <textarea
              style={inputBase}
              placeholder="Type a note (saved in task.remarks, visible to owner)"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
            <div style={{ marginTop: 8 }}>
              <button style={btn} onClick={() => onSaveRemarks(remarks)}>Save Note</button>
            </div>
          </div>

          {/* Status actions */}
          <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
            {task.status === "assigned"    && <button style={btn} onClick={() => onStatusChange("in_progress")}>Start</button>}
            {task.status === "in_progress" && <button style={btnPrimary} onClick={() => onStatusChange("done")}>Mark done</button>}
            {task.status !== "blocked"     && <button style={btn} onClick={() => onStatusChange("blocked")}>Block</button>}
            {task.status === "blocked"     && <button style={btn} onClick={() => onStatusChange("in_progress")}>Unblock</button>}
            {task.status !== "cancelled"   && <button style={btn} onClick={() => onStatusChange("cancelled")}>Cancel</button>}
          </div>
        </div>

        {/* Footer */}
        <div style={footer}>
          <button style={btnPrimary} onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
