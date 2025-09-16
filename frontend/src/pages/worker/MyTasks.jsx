import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { listMyTasks, updateTask, getCurrentUser } from "../../services/api";
import TaskDetailsModal from "./TaskDetailsModal";
import TaskUsageModal from "./TaskUsageModal"; // <-- NEW

function fmtDate(d) {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "-" : x.toLocaleDateString();
}
function daysLeft(due) {
  if (!due) return null;
  const x = new Date(due);
  const today = new Date();
  x.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.round((x - today) / (1000 * 60 * 60 * 24));
}
function dlBadge(due) {
  const dl = daysLeft(due);
  if (dl == null) return null;
  if (dl < 0) return <span className="badge badge-error">overdue</span>;
  if (dl === 0) return <span className="badge badge-warning">today</span>;
  if (dl <= 2) return <span className="badge badge-warning">{dl}d</span>;
  return <span className="badge badge-ghost">{dl}d</span>;
}
function pick(obj, keys, fallback = "") {
  for (const k of keys) if (obj?.[k]) return obj[k];
  return fallback;
}
function prodName(o) {
  const q = o?.quotationId;
  const p = q?.productId || q?.product;
  return pick(p, ["name", "productName"], "-");
}
function sizeLabel(o) {
  const s = o?.quotationId?.sizeId;
  if (!s) return "-";
  return s?.label || s?.name || `${s?.width || ""}x${s?.height || ""}`.replace(/^x$/, "-");
}
function colorMode(o) { return pick(o?.quotationId, ["colorMode", "color_mode"], "-"); }
function sides(o) { return String(pick(o?.quotationId, ["sides"], "-")); }

export default function MyTasks() {
  const user = getCurrentUser();

  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [filter, setFilter] = useState(searchParams.get("filter") || "active"); // active|done|blocked|all

  // details modal
  const [open, setOpen] = useState(false);
  const [activeTask, setActiveTask] = useState(null);

  // usage modal (NEW)
  const [openUsage, setOpenUsage] = useState(false);
  const [usageTask, setUsageTask] = useState(null);

  const load = useCallback(async () => {
    setBusy(true); setErr("");
    try {
      const list = await listMyTasks(); // backend returns *all* my tasks
      setRows(list);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // detect phase for page heading only
  const phase = useMemo(() => {
    const hasDesign = rows.some(t => t.type === "designing");
    const hasPrint  = rows.some(t => t.type === "printing");
    if (hasDesign && !hasPrint) return "designing";
    if (hasPrint && !hasDesign) return "printing";
    return "mixed";
  }, [rows]);

  const data = useMemo(() => {
    return rows
      .filter(t => {
        if (filter === "active") return !["done", "cancelled"].includes(t.status);
        if (filter === "done") return t.status === "done";
        if (filter === "blocked") return t.status === "blocked";
        return true;
      })
      .filter(t => {
        if (!q) return true;
        const o = t.orderId || {};
        const hay = [t.title, o.orderNo, prodName(o), o?.customerId?.name, o?.customerId?.first_name]
          .join(" ")
          .toLowerCase();
        return hay.includes(q.toLowerCase());
      });
  }, [rows, filter, q]);

  async function setStatus(task, status) {
    try {
      await updateTask(task._id, { status });
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  }

  function updateFilter(next) {
    setFilter(next);
    if (next) searchParams.set("filter", next);
    else searchParams.delete("filter");
    setSearchParams(searchParams, { replace: true });
  }

  function updateQuery(next) {
    setQ(next);
    if (next) searchParams.set("q", next);
    else searchParams.delete("q");
    setSearchParams(searchParams, { replace: true });
  }

  const heading =
    phase === "designing" ? "Assigned Designing Tasks"
    : phase === "printing" ? "Assigned Printing Tasks"
    : "Assigned Tasks";

  return (
    <div className="max-w-7xl mx-auto p-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
        <h2 className="text-xl font-semibold">{heading}</h2>
        <div className="flex items-center gap-2">
          <input
            className="input input-bordered w-60"
            placeholder="Search order / product / customer"
            value={q}
            onChange={e => updateQuery(e.target.value)}
          />
          <select
            className="select select-bordered"
            value={filter}
            onChange={e => updateFilter(e.target.value)}
          >
            <option value="active">active</option>
            <option value="done">done</option>
            <option value="blocked">blocked</option>
            <option value="all">all</option>
          </select>
          <button className="btn" onClick={load}>Refresh</button>
        </div>
      </div>

      {err && <div className="alert alert-error mb-3">{err}</div>}
      {busy ? <div>Loading…</div> : null}

      <div className="overflow-x-auto">
        <table className="table table-zebra">
          <thead>
            <tr>
              <th>Task</th>
              <th>Order</th>
              <th>Product</th>
              <th>Size</th>
              <th>Color/Sides</th>
              <th>Due</th>
              <th>Priority</th>
              <th>Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.map(t => {
              const o = t.orderId || {};
              const canOpenUsage = t.status === "done"; // <-- only when done
              return (
                <tr key={t._id}>
                  <td className="whitespace-pre">{t.title}</td>
                  <td>{o.orderNo || "-"}</td>
                  <td>{prodName(o)}</td>
                  <td>{sizeLabel(o)}</td>
                  <td>{colorMode(o)} / {sides(o)}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span>{fmtDate(t.dueDate)}</span> {dlBadge(t.dueDate)}
                    </div>
                  </td>
                  <td><span className="badge">{t.priority}</span></td>
                  <td><b>{t.status}</b></td>
                  <td className="text-right">
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        className="btn btn-xs"
                        onClick={() => { setActiveTask(t); setOpen(true); }}
                      >
                        View
                      </button>

                      {/* NEW: Usage button — only enabled when task is DONE */}
                      <button
                        className={`btn btn-xs ${canOpenUsage ? "btn-accent" : "btn-disabled"}`}
                        disabled={!canOpenUsage}
                        title={canOpenUsage ? "Record / edit material usage" : "Enabled when task is done"}
                        onClick={() => { setUsageTask(t); setOpenUsage(true); }}
                      >
                        Usage
                      </button>

                      {t.status === "assigned" &&
                        <button className="btn btn-xs" onClick={() => setStatus(t, "in_progress")}>Start</button>}
                      {t.status === "in_progress" &&
                        <button className="btn btn-xs btn-success" onClick={() => setStatus(t, "done")}>Done</button>}
                      {t.status !== "blocked" &&
                        <button className="btn btn-xs btn-warning" onClick={() => setStatus(t, "blocked")}>Block</button>}
                      {t.status === "blocked" &&
                        <button className="btn btn-xs" onClick={() => setStatus(t, "in_progress")}>Unblock</button>}
                      {t.status !== "cancelled" &&
                        <button className="btn btn-xs btn-ghost" onClick={() => setStatus(t, "cancelled")}>Cancel</button>}
                    </div>
                  </td>
                </tr>
              );
            })}
            {(!busy && data.length === 0) && (
              <tr><td colSpan={9} className="text-center opacity-70 py-8">No tasks found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <TaskDetailsModal
        open={open}
        task={activeTask}
        onClose={() => setOpen(false)}
        onStatusChange={async (status) => {
          if (!activeTask) return;
          await updateTask(activeTask._id, { status });
          await load();
        }}
        onSaveRemarks={async (remarks) => {
          if (!activeTask) return;
          await updateTask(activeTask._id, { remarks });
          await load();
        }}
      />

      {/* NEW: usage modal */}
      <TaskUsageModal
        open={openUsage}
        task={usageTask}
        onClose={() => setOpenUsage(false)}
        onSaved={load}     // refresh list after save
      />
    </div>
  );
}
