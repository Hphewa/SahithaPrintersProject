import { useEffect, useMemo, useState } from "react";
import {
  listMyTasks,
   updateTask,          // <- use this
  getCurrentUser,
} from "../../services/api";
import ReportUsageModal from "./ReportUsageModal";

const STATUSES = ["assigned", "in_progress", "blocked", "done", "cancelled"];

function fmtDate(d) {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "-" : x.toLocaleDateString();
}
function daysLeft(due) {
  if (!due) return null;
  const x = new Date(due); const today = new Date();
  x.setHours(0,0,0,0); today.setHours(0,0,0,0);
  return Math.round((x - today) / (1000*60*60*24));
}
function dlBadge(due){
  const dl = daysLeft(due);
  if (dl == null) return null;
  if (dl < 0)  return <span className="badge badge-error">overdue</span>;
  if (dl === 0) return <span className="badge badge-warning">today</span>;
  if (dl <= 2) return <span className="badge badge-warning">{dl}d</span>;
  return <span className="badge badge-ghost">{dl}d</span>;
}
function pick(obj, keys, fallback="") { for (const k of keys) if (obj?.[k]) return obj[k]; return fallback; }
function pickProdName(o){
  const q = o?.quotationId;
  const p = q?.productId || q?.product;
  return pick(p, ["name","productName"], "-");
}
function pickColorMode(o){ return pick(o?.quotationId, ["colorMode","color_mode"], "-"); }
function pickSides(o){ return String(pick(o?.quotationId, ["sides"], "-")); }
function pickSize(o){
  const s = o?.quotationId?.sizeId;
  if (!s) return "-";
  return s?.label || s?.name || `${s?.width || ""}x${s?.height || ""}`.replace(/^x$/,"-");
}
function pickDesignFile(o){
  const q = o?.quotationId;
  const f = pick(q, ["designFile","design_file","designUrl","design_url"], "");
  return f || "";
}
// WhatsApp helpers
function phoneDigits(x){ return (String(x||"").replace(/\D/g,"") || ""); }
function customerPhone(o){
  const c = o?.customerId || o?.orderId?.customerId;
  return phoneDigits(pick(c, ["phone_number","phone","mobile","contact","tel"], ""));
}
function shopPhone(){
  // set REACT_APP_SHOP_WHATSAPP=9477XXXXXXX in your env to override
  return process.env.REACT_APP_SHOP_WHATSAPP || "9477XXXXXXX";
}
function waLink(num, text){ return `https://wa.me/${num}?text=${encodeURIComponent(text||"")}`; }

export default function MyTasks(){
  const user = getCurrentUser();
  const role = user?.worker_role || user?.workerRole || "worker"; // designer | worker
  const type = role === "designer" ? "designing" : "printing";

  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("active"); // active | done | blocked | all

  // usage modal
  const [usageOpen, setUsageOpen] = useState(false);
  const [usageTask, setUsageTask] = useState(null);

  async function load(){
    setBusy(true); setErr("");
    try{
      const list = await listMyTasks({ type });
      setRows(list);
    }catch(e){
      setErr(e?.response?.data?.message || e.message);
    }finally{
      setBusy(false);
    }
  }
  useEffect(()=>{ load(); },[type]);

  const filtered = useMemo(()=>{
    const a = rows.filter(t => {
      if (filter === "active") return !["done","cancelled"].includes(t.status);
      if (filter === "done")   return t.status === "done";
      if (filter === "blocked")return t.status === "blocked";
      return true;
    }).filter(t => {
      if (!q) return true;
      const hay = [
        t.title, pickProdName(t.orderId), t.orderId?.orderNo,
        t.orderId?.customerId?.first_name, t.orderId?.customerId?.name
      ].join(" ").toLowerCase();
      return hay.includes(q.toLowerCase());
    });
    return a;
  },[rows, filter, q]);

 async function setStatus(t, status){
  try {
    await updateTask(t._id, { status });
    if (type === "printing" && status === "done") {
      setUsageTask(t);
      setUsageOpen(true);
    }
    await load();
  } catch (e) {
    alert(e?.response?.data?.message || e.message);
  }
}

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-5">
        <h2 className="text-xl font-semibold">
          {role === "designer" ? "My Designing Tasks" : "My Printing Tasks"}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <input className="input input-bordered w-56" placeholder="Search task / order / customer"
                 value={q} onChange={e=>setQ(e.target.value)} />
          <select className="select select-bordered" value={filter} onChange={e=>setFilter(e.target.value)}>
            <option value="active">active</option>
            <option value="done">done</option>
            <option value="blocked">blocked</option>
            <option value="all">all</option>
          </select>
          <button className="btn" onClick={load}>Refresh</button>
        </div>
      </div>

      {err && <div className="alert alert-error mb-3">{err}</div>}
      {busy && <div>Loading…</div>}
      {!busy && filtered.length === 0 && <div>No tasks.</div>}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(t => {
          const o = t.orderId || {};
          const prod = pickProdName(o);
          const color = pickColorMode(o);
          const sides = pickSides(o);
          const size  = pickSize(o);
          const file  = pickDesignFile(o);
          const cphone = customerPhone(o);
          return (
            <div key={t._id} className="card bg-base-100 border">
              <div className="card-body gap-2">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-semibold">{t.title}</div>
                    <div className="text-xs opacity-70">{o.orderNo}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="badge">{t.priority}</span>
                    {dlBadge(t.dueDate)}
                  </div>
                </div>

                <div className="text-sm">
                  <div><b>Product:</b> {prod}</div>
                  <div className="text-xs opacity-80">
                    <span>Color: {color}</span> • <span>Sides: {sides}</span> • <span>Size: {size}</span>
                  </div>
                  {file && (
                    <div className="text-xs">
                      Design file:{" "}
                      <a className="link" href={file} target="_blank" rel="noreferrer">
                        open
                      </a>
                    </div>
                  )}
                </div>

                {/* Designer-only quick WhatsApp */}
                {type === "designing" && (
                  <div className="flex gap-2">
                    {cphone && (
                      <a className="btn btn-sm"
                         href={waLink(cphone, `Hello, this is ${pick(o,"customerId.first_name","")} from Sahitha Printers regarding your order ${o.orderNo}.`)}
                         target="_blank" rel="noreferrer">WhatsApp Customer</a>
                    )}
                    <a className="btn btn-sm btn-ghost"
                       href={waLink(shopPhone(), `Hi, I'm the designer for ${o.orderNo}.`)}
                       target="_blank" rel="noreferrer">Shop WhatsApp</a>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {t.status === "assigned"   && <button className="btn btn-sm"           onClick={()=>setStatus(t,"in_progress")}>Start</button>}
                  {t.status === "in_progress"&& <button className="btn btn-sm btn-success" onClick={()=>setStatus(t,"done")}>Mark done</button>}
                  {t.status !== "blocked"    && <button className="btn btn-sm btn-warning" onClick={()=>setStatus(t,"blocked")}>Block</button>}
                  {t.status === "blocked"    && <button className="btn btn-sm"            onClick={()=>setStatus(t,"in_progress")}>Unblock</button>}
                  {t.status !== "cancelled"  && <button className="btn btn-sm btn-ghost"  onClick={()=>setStatus(t,"cancelled")}>Cancel</button>}
                  {type === "printing" && (t.status === "done") && (
                    <button className="btn btn-sm" onClick={()=>{ setUsageTask(t); setUsageOpen(true); }}>
                      Report materials
                    </button>
                  )}
                </div>

                <div className="text-xs opacity-70">
                  Due: {fmtDate(t.dueDate)} • Status: <b>{t.status}</b>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ReportUsageModal
        open={usageOpen}
        onClose={()=>setUsageOpen(false)}
        task={usageTask}
        onSaved={load}
      />
    </div>
  );
}
