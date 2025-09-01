// frontend/src/pages/worker/TaskDetailsModal.jsx
import { useEffect, useState } from "react";
import { getCurrentUser } from "../../services/api";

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

export default function TaskDetailsModal({ open, task, onClose, onStatusChange, onSaveRemarks }) {
  const u = getCurrentUser();
  const [remarks, setRemarks] = useState(task?.remarks || "");

  const o = task?.orderId || null;
  const c = o?.customerId || null;

  useEffect(() => {
    setRemarks(task?.remarks || "");
  }, [task?._id]); // re-sync when task changes

  if (!open || !task) return null;

  const file = designFile(o);
  const custPhone = customerPhone(o);
  const hello = `Hello, this is ${u?.name || "the designer"} from Sahitha Printers about your order ${o?.orderNo || ""}.`;

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-3xl">
        <h3 className="font-bold text-lg mb-2">{task.title}</h3>
        <div className="text-sm opacity-70 mb-4">Order: {o?.orderNo || "-"}</div>

        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <div>
            <div><b>Product:</b> {prodName(o)}</div>
            <div><b>Size:</b> {sizeLabel(o)}</div>
            <div><b>Color / Sides:</b> {colorMode(o)} / {sides(o)}</div>
            <div><b>Quantity:</b> {o?.quantity ?? "-"}</div>
            <div><b>Due:</b> {fmtDate(task.dueDate)}</div>
            <div><b>Status:</b> {task.status}</div>
          </div>
          <div>
            <div><b>Customer:</b> {c?.name || c?.first_name || "-"}</div>
            <div><b>Phone:</b> {c?.phone_number || "-"}</div>
            <div><b>Delivery mode:</b> {o?.deliveryMode || "-"}</div>
            {file && (
              <div>
                <b>Design file:</b>{" "}
                <a className="link" href={file} target="_blank" rel="noreferrer">Open</a>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {custPhone && (
            <a className="btn btn-sm" href={wa(custPhone, hello)} target="_blank" rel="noreferrer">
              WhatsApp Customer
            </a>
          )}
          <a className="btn btn-sm btn-ghost" href={wa(shopPhone(), `Hi, I'm the designer for order ${o?.orderNo || ""}.`)} target="_blank" rel="noreferrer">
            Shop WhatsApp
          </a>
        </div>

        <div className="mt-5">
          <label className="label"><span className="label-text">Message / note to owner</span></label>
          <textarea
            className="textarea textarea-bordered w-full min-h-24"
            placeholder="Type a note (saved in task.remarks, visible to owner)"
            value={remarks}
            onChange={e => setRemarks(e.target.value)}
          />
          <div className="mt-2 flex gap-2">
            <button className="btn btn-sm" onClick={() => onSaveRemarks(remarks)}>Save Note</button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {task.status === "assigned"    && <button className="btn btn-sm" onClick={() => onStatusChange("in_progress")}>Start</button>}
          {task.status === "in_progress" && <button className="btn btn-sm btn-success" onClick={() => onStatusChange("done")}>Mark done</button>}
          {task.status !== "blocked"     && <button className="btn btn-sm btn-warning" onClick={() => onStatusChange("blocked")}>Block</button>}
          {task.status === "blocked"     && <button className="btn btn-sm" onClick={() => onStatusChange("in_progress")}>Unblock</button>}
          {task.status !== "cancelled"   && <button className="btn btn-sm btn-ghost" onClick={() => onStatusChange("cancelled")}>Cancel</button>}
        </div>

        <div className="modal-action">
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
