import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { listAllTasks, fetchAssigneesByType } from "../../services/api";

const NAVY="#0B2A6B", SOFT="#F3F5F8", RED="#DC2626", GREEN="#16A34A", INDIGO="#3730A3", AMBER="#D97706", GRAY="#6B7280";

const taskChip = (s) => {
  const k = String(s||"").toLowerCase();
  if (k==="done")        return {bg:"#ECFDF5", text:GREEN,  b:"#DCFCE7", label:"done"};
  if (k==="in_progress") return {bg:"#FFFBEB", text:AMBER,  b:"#FEF3C7", label:"in progress"};
  if (k==="assigned")    return {bg:"#EEF2FF", text:INDIGO, b:"#E0E7FF", label:"assigned"};
  if (k==="blocked")     return {bg:"#FEF2F2", text:RED,    b:"#FEE2E2", label:"blocked"};
  return {bg:"#F3F4F6", text:GRAY, b:"#E5E7EB", label:k||"-"};
};
const prioChip = (p) => {
  const k=String(p||"").toLowerCase();
  if (k==="high")   return {bg:"#FEF2F2", text:RED,    b:"#FECACA", label:"high"};
  if (k==="medium") return {bg:"#EEF2FF", text:INDIGO, b:"#E0E7FF", label:"medium"};
  if (k==="low")    return {bg:"#F3F4F6", text:GRAY,   b:"#E5E7EB", label:"low"};
  return {bg:SOFT, text:NAVY, b:SOFT, label:p||"-"};
};
const fmt = (d)=> (d? new Date(d).toLocaleDateString() : "-");
const today0 = ()=>{const d=new Date(); d.setHours(0,0,0,0); return d.getTime();};

export default function AllTasks(){
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [rows,setRows]=useState([]);
  const [busy,setBusy]=useState(false);
  const [err,setErr]=useState("");
  const [page,setPage]=useState(1);
  const [total,setTotal]=useState(0);
  const [pageSize] = useState(20);

  // filters
  const [q,setQ]=useState(params.get("q")||"");
  const [status,setStatus]=useState(params.get("status")||"");
  const [priority,setPriority]=useState(params.get("priority")||"");
  const [type,setType]=useState(params.get("type")||"");
  const [assignee,setAssignee]=useState(params.get("assignee")||"");

  const [assignees,setAssignees]=useState([]);

  // merge both roles for the dropdown
  useEffect(()=>{
    let cancel=false;
    (async()=>{
      try{
        const a = await fetchAssigneesByType("designing");
        const b = await fetchAssigneesByType("printing");
        const seen=new Set(); const merged=[];
        [...(a||[]), ...(b||[])].forEach(x=>{
          if(!x?._id || seen.has(x._id)) return;
          seen.add(x._id); merged.push(x);
        });
        if(!cancel) setAssignees(merged);
      }catch{}
    })();
    return ()=>{cancel=true;};
  },[]);

  async function load(reset=false){
    setBusy(true); setErr("");
    try{
      const query = {
        q, status, priority, type, assignee,
        page: reset? 1 : page,
        pageSize, sort: "priorityThenDue",
      };
      const {data,total:tt,page:pp} = await listAllTasks(query);
      if(reset){ setRows(data); setPage(pp); setTotal(tt); }
      else { setRows(prev => [...prev, ...data]); setTotal(tt); }
      // sync URL
      const sp = new URLSearchParams({q,status,priority,type,assignee});
      setParams(sp, { replace:true });
    }catch(e){ setErr(e?.response?.data?.message || e.message); }
    finally{ setBusy(false); }
  }

  useEffect(()=>{ load(true); /* first load */ },[]); // eslint-disable-line
  useEffect(()=>{ load(true); }, [q,status,priority,type,assignee]); // eslint-disable-line

  const canLoadMore = rows.length < total;

  return (
    <div className="min-h-screen" style={{background:SOFT}}>
      <div className="max-w-6xl mx-auto px-4 py-5">
        <h2 className="text-xl font-semibold mb-3" style={{color:NAVY}}>All Tasks</h2>

        {/* Filters */}
        <div className="rounded-xl p-3 mb-4" style={{background:"white", border:`1px solid ${SOFT}`}}>
          <div className="grid md:grid-cols-5 gap-2">
            <input className="input input-bordered" placeholder="Search title…" value={q} onChange={e=>setQ(e.target.value)} />
            <select className="select select-bordered" value={status} onChange={e=>setStatus(e.target.value)}>
              <option value="">status: all</option>
              <option value="assigned">assigned</option>
              <option value="in_progress">in progress</option>
              <option value="done">done</option>
              <option value="blocked">blocked</option>
              <option value="cancelled">cancelled</option>
            </select>
            <select className="select select-bordered" value={priority} onChange={e=>setPriority(e.target.value)}>
              <option value="">priority: all</option>
              <option value="high">high</option>
              <option value="medium">medium</option>
              <option value="low">low</option>
            </select>
            <select className="select select-bordered" value={type} onChange={e=>setType(e.target.value)}>
              <option value="">type: all</option>
              <option value="designing">designing</option>
              <option value="printing">printing</option>
              <option value="delivery">delivery</option>
            </select>
            <select className="select select-bordered" value={assignee} onChange={e=>setAssignee(e.target.value)}>
              <option value="">assignee: all</option>
              {assignees.map(a=> <option key={a._id} value={a._id}>{a.name} • {a.role}</option>)}
            </select>
          </div>
        </div>

        {err && <div className="alert alert-error mb-3">{err}</div>}

        {/* Table */}
        <div className="rounded-2xl bg-white shadow-sm" style={{border:`1px solid ${SOFT}`}}>
          <div className="overflow-x-auto">
            <table className="table w-full">
              <thead style={{background:SOFT, color:NAVY}}>
                <tr className="text-xs uppercase">
                  <th>Task</th>
                  <th>Order</th>
                  <th>Type</th>
                  <th>Priority</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th>Assignee</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map(t=>{
                  const pr = prioChip(t.priority), st = taskChip(t.status);
                  const overdue = t.dueDate && new Date(t.dueDate).getTime() < today0() && t.status!=="done";
                  return (
                    <tr key={t._id}>
                      <td className="max-w-xs truncate">{t.title}</td>
                      <td className="font-mono">{t.orderId?.orderNo || "-"}</td>
                      <td>{t.type}</td>
                      <td>
                        <span className="px-2 py-1 rounded-full text-xs font-medium" style={{background:pr.bg,color:pr.text,border:`1px solid ${pr.b}`}}>
                          {pr.label}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <span>{fmt(t.dueDate)}</span>
                          {overdue && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium" style={{background:"#FEF2F2",color:RED,border:"1px solid #FECACA"}}>
                              Overdue
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className="px-2 py-1 rounded-full text-xs font-medium" style={{background:st.bg,color:st.text,border:`1px solid ${st.b}`}}>
                          {st.label}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <span>{t.assignedTo?.name || "-"}</span>
                          {typeof t.workloadPct==="number" && (
                            <div style={{width:80, height:6, borderRadius:999, background:SOFT, overflow:"hidden"}}>
                              <div style={{width:`${t.workloadPct}%`, height:"100%", background:NAVY}}/>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        <button className="btn btn-sm" style={{borderColor:NAVY,color:NAVY,background:"white"}}
                                onClick={()=>navigate(`/owner/orders/${t.orderId?._id}`)}>
                          Open order
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {rows.length===0 && !busy && (
                  <tr><td className="p-6 text-center opacity-70" colSpan={8}>No tasks match your filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="p-3 flex items-center justify-between">
            <div className="text-sm" style={{color:NAVY}}>
              Showing {rows.length} of {total}
            </div>
            <div className="flex gap-2">
              <button className="btn" style={{borderColor:NAVY, color:NAVY, background:"white"}} onClick={()=>load(true)} disabled={busy}>Refresh</button>
              <button className="btn text-white" style={{background:NAVY, borderColor:NAVY}} disabled={!canLoadMore||busy}
                onClick={()=>{ setPage(p=>p+1); load(false); }}>
                {busy ? "Loading…" : canLoadMore ? "Load more" : "All loaded"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
