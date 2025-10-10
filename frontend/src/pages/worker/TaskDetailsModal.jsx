// frontend/src/pages/worker/TaskDetailsModal.jsx
import { useEffect, useState } from "react";
import { getCurrentUser } from "../../services/api";

/* -------- brand palette -------- */
const NAVY = "#0B2A6B";
const DANGER = "#E5484D";

/* -------- helpers -------- */
function pick(obj, keys, fallback = "") { for (const k of keys) if (obj?.[k]) return obj[k]; return fallback; }
function prodName(o){ const q=o?.quotationId; const p=q?.productId||q?.product; return pick(p,["name","productName"],"-"); }
function sizeLabel(o){ const s=o?.quotationId?.sizeId; if(!s) return "-"; return s?.label||s?.name||`${s?.width||""}x${s?.height||""}`.replace(/^x$/,"-"); }
function colorMode(o){ return pick(o?.quotationId,["colorMode","color_mode"],"-"); }
function sides(o){ return String(pick(o?.quotationId,["sides"],"-")); }
function designFile(o){ const q=o?.quotationId; const f=pick(q,["designFile","design_file","designUrl","design_url"],""); return f||""; }
function fmtDate(d){ if(!d) return "-"; const x=new Date(d); return Number.isNaN(x.getTime())?"-":x.toLocaleDateString(); }
function digits(x){ return (String(x||"").replace(/\D/g,"")||""); }
function customerPhone(o){ const c=o?.customerId||o?.orderId?.customerId; return digits(pick(c,["phone_number","phone","mobile","contact","tel"],"")); }
function wa(num,text){ return `https://wa.me/${num}?text=${encodeURIComponent(text||"")}`; }

/* -------- small atoms -------- */
function Stat({ label, value }) {
  return (
    <div className="grid gap-1">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="truncate font-semibold text-[color:var(--navy)]">{value}</div>
    </div>
  );
}
function Chip({ children, tone = "soft" }) {
  const base = "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium";
  const styles =
    tone === "danger"
      ? `border border-[${DANGER}] bg-rose-50 text-[${DANGER}]`
      : `border border-slate-200 bg-slate-50 text-[var(--navy)]`;
  return <span className={`${base} ${styles}`}>{children}</span>;
}
function Btn({ children, onClick, href, target, variant = "outlineNavy", size = "md" }) {
  const sizes = { sm: "h-8 px-3 text-sm", md: "h-9 px-4 text-sm", lg: "h-10 px-5 text-base" }[size];
  const base =
    `inline-flex items-center gap-2 rounded-full font-medium transition
     focus:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(11,42,107,.14)] ${sizes}`;

  const variants = {
    primary: `${base} text-white bg-[${NAVY}] hover:bg-[#0A245E]`,
    outlineNavy: `${base} text-[${NAVY}] border border-[${NAVY}] bg-white hover:bg-slate-50`,
    soft: `${base} text-[${NAVY}] border border-slate-200 bg-slate-50 hover:bg-slate-100`,
    dangerOutline: `${base} text-[${DANGER}] border border-[${DANGER}] bg-white hover:bg-rose-50`,
    // WhatsApp brand green (matches your icon)
    whatsapp: `${base} text-white bg-[#1BD741] hover:bg-[#169C36]`,
  };

  const props = { className: variants[variant], onClick };
  if (href) return <a href={href} target={target} rel="noreferrer" {...props}>{children}</a>;
  return <button {...props}>{children}</button>;
}

/* -------- component -------- */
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
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-[rgba(11,42,107,0.20)] p-4"
      role="dialog" aria-modal="true"
      style={{ ["--navy"]: NAVY }}
      onClick={(e)=>{ if(e.target===e.currentTarget) onClose?.(); }}
    >
      <div className="w-[min(860px,92vw)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="m-0 text-lg font-semibold text-[var(--navy)]">{task.title}</h3>
              <p className="mt-0.5 text-xs text-slate-500">Order: {o?.orderNo || "-"}</p>
            </div>
            <button
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(11,42,107,.14)]"
              onClick={onClose} aria-label="Close" title="Close"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-5 py-4 text-[var(--navy)]">
          {/* Details grid */}
          <div className="grid gap-5 md:grid-cols-2">
            <div className="grid gap-3">
              <Stat label="Product" value={prodName(o)} />
              <Stat label="Size" value={sizeLabel(o)} />
              <Stat label="Color / Sides" value={`${colorMode(o)} / ${sides(o)}`} />
              <Stat label="Quantity" value={o?.quantity ?? "-"} />
            </div>
            <div className="grid gap-3">
              <Stat label="Due" value={fmtDate(task.dueDate)} />
              <div className="grid gap-1">
                <div className="text-xs text-slate-500">Status</div>
                <div><Chip>{task.status}</Chip></div>
              </div>
              <Stat label="Customer" value={c?.name || c?.first_name || "-"} />
              <Stat label="Phone" value={c?.phone_number || "-"} />
              <Stat label="Delivery" value={o?.deliveryMode || "-"} />
              {file && (
                <div className="grid gap-1">
                  <div className="text-xs text-slate-500">Design file</div>
                  <a
                    className="w-fit text-[var(--navy)] underline decoration-2 underline-offset-2 hover:opacity-80"
                    href={file} target="_blank" rel="noreferrer"
                  >Open</a>
                </div>
              )}
            </div>
          </div>

          {/* Quick actions */}
          <div className="mt-4 flex flex-wrap gap-2">
            {custPhone && (
              <Btn variant="whatsapp" href={wa(custPhone, hello)} target="_blank">
                <img
                  src="/whatsapp.png"
                  alt=""
                  aria-hidden="true"
                  className="h-5 w-5 object-contain -ml-0.5 select-none pointer-events-none"
                />
                <span>WhatsApp Customer</span>
              </Btn>
            )}
          </div>

          {/* Note box */}
          <div className="mt-5">
            <div className="text-xs text-slate-500">Message / note to owner</div>
            <textarea
              className="mt-1 w-full min-h-[110px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-[var(--navy)] outline-none focus:ring-4 focus:ring-[rgba(11,42,107,.14)]"
              placeholder="Type a note (saved in task.remarks, visible to owner)"
              value={remarks}
              onChange={(e)=>setRemarks(e.target.value)}
            />
            <div className="mt-2">
              <Btn variant="soft" onClick={()=>onSaveRemarks(remarks)}>Save Note</Btn>
            </div>
          </div>

          {/* Status actions */}
          <div className="mt-5 flex flex-wrap gap-2">
            {task.status === "assigned"    && <Btn variant="soft" onClick={()=>onStatusChange("in_progress")}>Start</Btn>}
            {task.status === "in_progress" && <Btn variant="primary" onClick={()=>onStatusChange("done")}>Mark done</Btn>}
            {task.status !== "blocked"     && <Btn variant="dangerOutline" onClick={()=>onStatusChange("blocked")}>Block</Btn>}
            {task.status === "blocked"     && <Btn variant="outlineNavy" onClick={()=>onStatusChange("in_progress")}>Unblock</Btn>}
            {task.status !== "cancelled"   && <Btn variant="outlineNavy" onClick={()=>onStatusChange("cancelled")}>Cancel</Btn>}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3">
          <Btn variant="primary" size="lg" onClick={onClose}>Close</Btn>
        </div>
      </div>
    </div>
  );
}
