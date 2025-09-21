// frontend/src/pages/work/MyTasks.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { listMyTasks, updateTask, getCurrentUser } from "../../services/api";
import TaskDetailsModal from "./TaskDetailsModal";
import TaskUsageModal from "./TaskUsageModal";

/* Palette (only these three) */
const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";
const WHITE = "#FFFFFF";

/* ---------- helpers ---------- */
function fmtDate(d){ if(!d) return "-"; const x=new Date(d); return Number.isNaN(x.getTime())?"-":x.toLocaleDateString(); }
function daysLeft(due){ if(!due) return null; const x=new Date(due), t=new Date(); x.setHours(0,0,0,0); t.setHours(0,0,0,0); return Math.round((x-t)/(1000*60*60*24)); }
function pick(o,keys,f=""){ for(const k of keys) if(o?.[k]) return o[k]; return f; }
function prodName(o){ const q=o?.quotationId; const p=q?.productId||q?.product; return pick(p,["name","productName"],"-"); }
function sizeLabel(o){ const s=o?.quotationId?.sizeId; if(!s) return "-"; return s?.label||s?.name||`${s?.width||""}x${s?.height||""}`.replace(/^x$/,"-"); }
function colorMode(o){ return pick(o?.quotationId,["colorMode","color_mode"],"-"); }
function sides(o){ return String(pick(o?.quotationId,["sides"],"-")); }

/* ---------- atoms ---------- */
const wrap   = { maxWidth: 1080, margin: "0 auto", padding: "20px 16px" };
const title  = { color: NAVY, fontSize: 22, fontWeight: 800, margin: 0 };

const bar    = { display:"flex", gap:10, alignItems:"center", flexWrap:"wrap" };
const input  = { height:40, padding:"0 12px", borderRadius:12, border:"1px solid #E3E8EF", background:WHITE, color:NAVY, fontWeight:600, outline:"none" };
const select = { ...input };
const btnPrimary = { height:40, padding:"0 14px", borderRadius:12, border:`1px solid ${NAVY}`, background:NAVY, color:WHITE, fontWeight:800, cursor:"pointer" };

function Chip({ children }) {
  return (
    <span style={{
      display:"inline-flex", alignItems:"center", height:24, padding:"0 10px",
      borderRadius:999, background:WHITE, border:`1px solid #E3E8EF`,
      color:NAVY, fontWeight:800, fontSize:12
    }}>{children}</span>
  );
}
function DueBadge({ due }) {
  const d = daysLeft(due);
  if (d == null) return null;
  return <Chip>{d < 0 ? "overdue" : d === 0 ? "today" : `${d}d`}</Chip>;
}
function LabelVal({ label, value }) {
  return (
    <div style={{ display:"grid", gap:4, minWidth:0 }}>
      <div style={{ fontSize:12, color:NAVY, opacity:.7 }}>{label}</div>
      <div style={{ fontWeight:700, color:NAVY, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{value}</div>
    </div>
  );
}
function GhostBtn({ children, disabled, onClick, title }) {
  return (
    <button
      title={title}
      onClick={onClick}
      disabled={disabled}
      style={{
        height:34, padding:"0 12px", borderRadius:999,
        border:"1px solid #E3E8EF", background:WHITE, color:NAVY,
        fontWeight:800, cursor: disabled ? "default" : "pointer",
        opacity: disabled ? .5 : 1
      }}
    >
      {children}
    </button>
  );
}

/* ---------- page ---------- */
export default function MyTasks(){
  const me = getCurrentUser();                       // { role: "worker" | "designer" | ... }
  const isWorker = String(me?.role||"").toLowerCase() === "worker";

  const [rows,setRows]=useState([]);
  const [busy,setBusy]=useState(false);
  const [err,setErr]=useState("");
  const [open,setOpen]=useState(false);
  const [activeTask,setActiveTask]=useState(null);
  const [openUsage,setOpenUsage]=useState(false);
  const [usageTask,setUsageTask]=useState(null);

  const [sp,setSP]=useSearchParams();
  const [q,setQ]=useState(sp.get("q")||"");
  const [filter,setFilter]=useState(sp.get("filter")||"active");

  const load=useCallback(async()=>{
    setBusy(true); setErr("");
    try { setRows(await listMyTasks()); } catch(e){ setErr(e?.response?.data?.message||e.message); }
    finally { setBusy(false); }
  },[]);
  useEffect(()=>{ load(); },[load]);

  const heading = useMemo(()=>{
    const hasD=rows.some(t=>t.type==="designing"), hasP=rows.some(t=>t.type==="printing");
    if(hasD&&!hasP) return "Assigned Designing Tasks";
    if(hasP&&!hasD) return "Assigned Printing Tasks";
    return "Assigned Tasks";
  },[rows]);

  const data = useMemo(()=>(
    rows
      .filter(t=>{
        if(filter==="active") return !["done","cancelled"].includes(t.status);
        if(filter==="done") return t.status==="done";
        if(filter==="blocked") return t.status==="blocked";
        return true;
      })
      .filter(t=>{
        if(!q) return true;
        const o=t.orderId||{};
        const hay=[t.title,o.orderNo,prodName(o),o?.customerId?.name,o?.customerId?.first_name].join(" ").toLowerCase();
        return hay.includes(q.toLowerCase());
      })
  ),[rows,filter,q]);

  async function setStatus(task,status){ await updateTask(task._id,{status}); await load(); }
  function updFilter(v){ setFilter(v); if(v) sp.set("filter",v); else sp.delete("filter"); setSP(sp,{replace:true}); }
  function updQuery(v){ setQ(v); if(v) sp.set("q",v); else sp.delete("q"); setSP(sp,{replace:true}); }

  return (
    <div style={wrap}>
      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, marginBottom:12, flexWrap:"wrap" }}>
        <h2 style={title}>{heading}</h2>
        <div style={bar}>
          <input style={{...input, width:320}} placeholder="Search order / product / customer" value={q} onChange={e=>updQuery(e.target.value)} />
          <select style={select} value={filter} onChange={e=>updFilter(e.target.value)}>
            <option value="active">active</option>
            <option value="done">done</option>
            <option value="blocked">blocked</option>
            <option value="all">all</option>
          </select>
          <button style={btnPrimary} onClick={load}>Refresh</button>
        </div>
      </div>

      {/* List */}
      {busy && <div style={{color:NAVY,fontWeight:800, padding:"6px 2px"}}>Loading…</div>}
      {err && (
        <div style={{border:`1px solid #E3E8EF`, color:NAVY, background:WHITE, padding:10, borderRadius:12, fontWeight:700, marginBottom:12}}>
          {err}
        </div>
      )}
      {!busy && data.length===0 && (
        <div style={{color:NAVY, opacity:.7, textAlign:"center", padding:"28px 0", fontWeight:800}}>No tasks found.</div>
      )}

      <div style={{ display:"grid", gap:12 }}>
        {data.map((t)=> {
          const o = t.orderId || {};

          // Usage visible ONLY to workers AND when task is done
          const showUsage = isWorker && t.status === "done";

          return (
            <div
              key={t._id}
              style={{
                border:"1px solid #EDEFF3",
                background:WHITE,
                borderRadius:16,
                boxShadow:"0 8px 24px rgba(11,42,107,0.06)",
                transition:"transform .12s ease, box-shadow .12s ease"
              }}
              onMouseEnter={(e)=>{ e.currentTarget.style.transform="translateY(-2px)"; e.currentTarget.style.boxShadow="0 12px 28px rgba(11,42,107,0.10)"; }}
              onMouseLeave={(e)=>{ e.currentTarget.style.transform="none"; e.currentTarget.style.boxShadow="0 8px 24px rgba(11,42,107,0.06)"; }}
            >
              {/* header */}
              <div style={{
                display:"flex", justifyContent:"space-between", alignItems:"center",
                padding:"12px 14px", background: SOFT, borderBottom:"1px solid #EDEFF3"
              }}>
                <div style={{ display:"flex", gap:10, alignItems:"center", minWidth:0 }}>
                  <div style={{ color:NAVY, fontWeight:800, fontSize:16, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                    {t.title}
                  </div>
                  <Chip>{o.orderNo || "-"}</Chip>
                </div>
                <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                  <Chip>{t.priority}</Chip>
                  <Chip>{t.status}</Chip>
                  <DueBadge due={t.dueDate}/>
                </div>
              </div>

              {/* body */}
              <div style={{ display:"grid", gridTemplateColumns:"1fr auto", gap:16, padding:"14px" }}>
                {/* details grid */}
                <div style={{
                  display:"grid", gap:12,
                  gridTemplateColumns:"repeat(2, minmax(220px, 1fr))"
                }}>
                  <LabelVal label="Product" value={prodName(o)} />
                  <LabelVal label="Size" value={sizeLabel(o)} />
                  <LabelVal label="Color / Sides" value={`${colorMode(o)} / ${sides(o)}`} />
                  <LabelVal label="Due date" value={fmtDate(t.dueDate)} />
                </div>

                {/* actions */}
                <div style={{ display:"flex", alignItems:"center", gap:8, justifyContent:"flex-end", flexWrap:"wrap" }}>
                  <button
                    style={{ height:34, padding:"0 14px", borderRadius:999, border:`1px solid ${NAVY}`, background:NAVY, color:WHITE, fontWeight:800, cursor:"pointer" }}
                    onClick={()=>{ setActiveTask(t); setOpen(true); }}
                  >
                    View
                  </button>

                  {showUsage && (
                    <GhostBtn
                      onClick={()=>{ setUsageTask(t); setOpenUsage(true); }}
                      title="Record / edit material usage"
                    >
                      Usage
                    </GhostBtn>
                  )}

                  {t.status==="assigned"    && <GhostBtn onClick={()=>setStatus(t,"in_progress")}>Start</GhostBtn>}
                  {t.status==="in_progress" && <GhostBtn onClick={()=>setStatus(t,"done")}>Done</GhostBtn>}
                  {t.status!=="blocked"     && <GhostBtn onClick={()=>setStatus(t,"blocked")}>Block</GhostBtn>}
                  {t.status==="blocked"     && <GhostBtn onClick={()=>setStatus(t,"in_progress")}>Unblock</GhostBtn>}
                  {t.status!=="cancelled"   && <GhostBtn onClick={()=>setStatus(t,"cancelled")}>Cancel</GhostBtn>}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modals */}
      <TaskDetailsModal
        open={open}
        task={activeTask}
        onClose={()=>setOpen(false)}
        onStatusChange={async (status)=>{ if(!activeTask) return; await updateTask(activeTask._id,{status}); await load(); }}
        onSaveRemarks={async (remarks)=>{ if(!activeTask) return; await updateTask(activeTask._id,{remarks}); await load(); }}
      />
      <TaskUsageModal
        open={openUsage}
        task={usageTask}
        onClose={()=>setOpenUsage(false)}
        onSaved={load}
      />
    </div>
  );
}
