import { useEffect, useState } from "react";
import { listDeliveries, updateDelivery, cancelDelivery, updateDeliveryStatus } from "../../services/api";

function fmtDate(d){ if(!d) return "-"; const x=new Date(d); return Number.isNaN(x.getTime())?"-":x.toLocaleDateString(); }
function badge(s){
  const map = {
    assigned: "badge-warning",
    in_transit: "badge-info",
    delivered: "badge-success",
    cancelled: "badge-neutral",
  };
  return <span className={`badge ${map[s]||"badge-ghost"}`}>{s}</span>;
}
function mapsUrl(address){
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address||"")}&travelmode=driving`;
}

export default function DeliveryOrders(){
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr]   = useState("");

  async function load(){
    setBusy(true); setErr("");
    try{ const list = await listDeliveries(); setRows(list); }
    catch(e){ setErr(e?.response?.data?.message || e.message); }
    finally{ setBusy(false); }
  }
  useEffect(()=>{ load(); },[]);

  async function onCancel(d){
    if(!window.confirm("Cancel this delivery assignment?")) return;
    try{ await cancelDelivery(d._id); await load(); }
    catch(e){ alert(e?.response?.data?.message || e.message); }
  }

  async function onMarkTransit(d){
    try{ await updateDeliveryStatus(d._id, "in_transit"); await load(); }
    catch(e){ alert(e?.response?.data?.message || e.message); }
  }
  async function onMarkDelivered(d){
    try{ await updateDeliveryStatus(d._id, "delivered"); await load(); }
    catch(e){ alert(e?.response?.data?.message || e.message); }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">Delivery Orders</h2>
        <button className="btn" onClick={load}>Refresh</button>
      </div>

      {err && <div className="alert alert-error mb-3">{err}</div>}
      {busy && <div>Loading…</div>}
      {!busy && rows.length===0 && <div>No deliveries found.</div>}

      {!busy && rows.length>0 && (
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Assigned to</th>
                <th>Address</th>
                <th>Delivery date</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d)=>(
                <tr key={d._id}>
                  <td className="font-mono">{d.orderId?.orderNo}</td>
                  <td>
                    {d.orderId?.customerId?.first_name || d.orderId?.customerId?.name}{" "}
                    {d.orderId?.customerId?.last_name || ""}
                  </td>
                  <td>{d.assignedTo?.name}</td>
                  <td className="max-w-xs truncate">{d.address}</td>
                  <td>{fmtDate(d.deliveryDate)}</td>
                  <td>{badge(d.status)}</td>
                  <td className="flex gap-2">
                    <a className="btn btn-sm" href={mapsUrl(d.address)} target="_blank" rel="noreferrer">Map</a>

                    {d.status==="assigned" && (
                      <>
                        {/* Simple reassign: open a native prompt for demo; you can replace with a modal */}
                        <button
                          className="btn btn-sm"
                          onClick={async ()=>{
                            const newDate = prompt("Change delivery date (YYYY-MM-DD)", (d.deliveryDate||"").slice(0,10));
                            if(!newDate) return;
                            try{
                              await updateDelivery(d._id, { deliveryDate: newDate });
                              await load();
                            }catch(e){ alert(e?.response?.data?.message || e.message); }
                          }}
                        >
                          Edit
                        </button>
                        <button className="btn btn-sm btn-error" onClick={()=>onCancel(d)}>Cancel</button>
                      </>
                    )}

                    {d.status==="assigned" && (
                      <button className="btn btn-sm" onClick={()=>onMarkTransit(d)}>Mark in transit</button>
                    )}
                    {d.status==="in_transit" && (
                      <button className="btn btn-sm btn-success" onClick={()=>onMarkDelivered(d)}>Mark delivered</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
