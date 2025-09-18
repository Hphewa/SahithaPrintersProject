// frontend/src/pages/inventory/MaterialUsageInbox.jsx
import { useEffect, useState } from "react";
import { listUsageInbox, verifyTaskUsage } from "../../services/api";

function fmt(d) { try { return new Date(d).toLocaleString(); } catch { return "-"; } }

export default function MaterialUsageInbox() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [status, setStatus] = useState("pending"); // pending|approved|rejected|all
  const [expanded, setExpanded] = useState({});    // { [usageId]: boolean }

  async function load() {
    setLoading(true); setErr("");
    try {
      const list = await listUsageInbox(status === "all" ? {} : { status });
      setRows(list);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [status]);

  async function doVerify(id, approve) {
    const note = approve ? (prompt("Optional note (approve)") || "") : (prompt("Reason (reject)") || "");
    try {
      await verifyTaskUsage(id, { approve, note });
      await load();
    } catch (e) {
      const r = e?.response;
      if (r?.status === 409 && r?.data?.details?.length) {
        const lines = r.data.details.map(d =>
          `${d.name || d.code || d.id}: need ${d.needed}${d.uom ? " " + d.uom : ""}, available ${d.available}${d.uom ? " " + d.uom : ""}`
        );
        alert(`Not enough stock to approve:\n\n${lines.join("\n")}`);
      } else {
        alert(r?.data?.message || e.message);
      }
    }
  }

  const MAX_COLLAPSED = 4;
  const toggle = (id) => setExpanded((s) => ({ ...s, [id]: !s[id] }));

  return (
    <div className="max-w-6xl mx-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-semibold">Material Usage – Verification</h1>
          <p className="text-sm opacity-70">Approve or reject workers’ material usage submissions</p>
        </div>
        <div className="flex items-center gap-2">
          <select className="select select-bordered" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="pending">pending</option>
            <option value="approved">approved</option>
            <option value="rejected">rejected</option>
            <option value="all">all</option>
          </select>
          <button className="btn" onClick={load}>Refresh</button>
        </div>
      </div>

      {err && <div className="alert alert-error mb-3">{err}</div>}

      {loading ? <div>Loading…</div> : rows.length === 0 ? (
        <div className="p-6 bg-gray-50 rounded text-sm">No records.</div>
      ) : (
        <div className="overflow-x-auto rounded border">
          <table className="table">
            <thead>
              <tr>
                <th>Submitted</th>
                <th>Order</th>
                <th>Task</th>
                <th>By</th>
                <th>Items</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const showAll = !!expanded[r._id];
                const items = r.items || [];
                const visible = showAll ? items : items.slice(0, MAX_COLLAPSED);

                return (
                  <tr key={r._id}>
                    <td>{fmt(r.submittedAt)}</td>
                    <td>{r.orderId?.orderNo || "-"}</td>
                    <td>{r.task?.title || "-"}</td>
                    <td>{r.submittedBy?.usermail || "-"}</td>
                    <td className="align-top">
                      {items.length ? (
                        <>
                          <div className="space-y-1">
                            {visible.map((it, idx) => (
                              <div key={idx} className="flex items-center gap-2 whitespace-nowrap">
                                <span className="opacity-60">
                                  {it?.material?.materialId ? `[${it.material.materialId}]` : ""}
                                </span>
                                <span>{it?.material?.name || "-"}</span>
                                <span className="ml-auto">
                                  × {it?.qty}{it?.material?.uom ? ` ${it.material.uom}` : ""}
                                </span>
                              </div>
                            ))}
                          </div>
                          {items.length > MAX_COLLAPSED && (
                            <button
                              className="btn btn-link btn-xs mt-1 p-0"
                              onClick={() => toggle(r._id)}
                            >
                              {showAll ? "Show less" : `+${items.length - MAX_COLLAPSED} more`}
                            </button>
                          )}
                        </>
                      ) : "-"}
                    </td>
                    <td><span className="badge">{r.status}</span></td>
                    <td className="text-right">
                      {r.status === "pending" ? (
                        <div className="flex gap-2 justify-end">
                          <button className="btn btn-xs btn-success" onClick={() => doVerify(r._id, true)}>Approve</button>
                          <button className="btn btn-xs btn-warning" onClick={() => doVerify(r._id, false)}>Reject</button>
                        </div>
                      ) : (
                        <span className="opacity-60">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
