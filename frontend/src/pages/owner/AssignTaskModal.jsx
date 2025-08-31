import { useEffect, useMemo, useState } from "react";
import { fetchAssigneesByType, createTaskForOrder, listTasksByOrder } from "../../services/api";

const STATUSES = ["assigned", "in_progress", "blocked", "done", "cancelled"];
const TYPE_LABEL = { designing: "Designers", printing: "Workers", delivery: "Delivery" };

function wlClass(pct) {
  if (pct > 70) return "badge-error";
  if (pct >= 40) return "badge-warning";
  return "badge-success";
}

function startOfToday() { const d = new Date(); d.setHours(0,0,0,0); return d; }
function normDate(d) { const x = new Date(d); x.setHours(0,0,0,0); return x; }

export default function AssignTaskModal({ open, onClose, order, onCreated, needDate, presetType }) {
  const [assignees, setAssignees] = useState([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasDesigning, setHasDesigning] = useState(false);
  const [designDone, setDesignDone] = useState(false);

  const allowDelivery = (order?.status || "").toLowerCase() === "ready" &&
                        ((order?.deliveryMode || order?.delivery_mode) === "delivery");

  const [form, setForm] = useState({
    title: "",
    type: "designing",
    assignedTo: "",
    priority: "medium",
    status: "assigned",
    description: "",
    remarks: "",
    dueDate: "",
  });

  // Load existing tasks for gating (only 2 prod tasks allowed)
  async function loadGates() {
    if (!order?._id) return;
    const items = await listTasksByOrder(order._id);
    const d = items.find(t => t.type === "designing");
    setHasDesigning(!!d);
    setDesignDone(!!d && d.status === "done");
  }

  async function loadAssignees(t) {
    const rows = await fetchAssigneesByType(t);
    setAssignees(rows);
  }

  useEffect(() => {
    if (!open) return;
    setErr("");
    const initialType = presetType || "designing";
    setForm(s => ({
      ...s,
      title: s.title || `Task for ${order?.orderNo || ""}`.trim(),
      type: initialType,
      assignedTo: "",
      dueDate: "",
    }));
    loadGates();
    loadAssignees(initialType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    loadAssignees(form.type);
    setForm(s => ({ ...s, assignedTo: "" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.type]);

  const chosen = useMemo(
    () => assignees.find(a => a._id === form.assignedTo) || null,
    [assignees, form.assignedTo]
  );

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm(s => ({ ...s, [name]: value }));
  };

  function validateDateWindow() {
    const due = normDate(form.dueDate);
    const today = startOfToday();
    if (Number.isNaN(due.getTime())) return "Please pick a valid due date.";
    if (due < today) return "Due date cannot be in the past.";

    if (form.type === "designing" || form.type === "printing") {
      if (needDate) {
        const nd = normDate(needDate);
        if (due > nd) return "Due date must be on or before the quotation need date.";
      }
    }
    return "";
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!order?._id) return;

    // gating rules
    if (form.type === "designing" && hasDesigning) {
      return setErr("This order already has a Designing task.");
    }
    if (form.type === "printing" && !designDone) {
      return setErr("Designing task must be DONE before assigning the worker task.");
    }
    if (form.type === "delivery" && !allowDelivery) {
      return setErr("You can assign Delivery only after the order is READY and delivery mode is 'delivery'.");
    }

    const dateErr = validateDateWindow();
    if (dateErr) return setErr(dateErr);

    if (!form.assignedTo) return setErr("Please choose an assignee.");

    if (chosen?.workloadPct >= 80) {
      const ok = window.confirm(`Warning: ${chosen.name} is at ${chosen.workloadPct}% workload. Continue?`);
      if (!ok) return;
    }

    try {
      setBusy(true);
      setErr("");
      const payload = { ...form, dueDate: new Date(form.dueDate).toISOString() };
      await createTaskForOrder(order._id, payload);
      onCreated?.();
      onClose();
      setForm(s => ({ ...s, description: "", remarks: "", assignedTo: "" }));
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  // Type options:
  // - Before READY: only designing + printing (printing disabled until designDone)
  // - At READY + delivery mode: allow delivery
  const typeOptions = [
    { value: "designing", label: "designing", disabled: hasDesigning },
    { value: "printing",  label: "printing",  disabled: !designDone },
    ...(allowDelivery ? [{ value: "delivery", label: "delivery", disabled: false }] : []),
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
      <div className="bg-base-100 w-full max-w-2xl rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Assign Task – {order?.orderNo}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        {err && <div className="alert alert-error mb-3">{err}</div>}

        <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            className="input input-bordered"
            name="title"
            placeholder="Task title"
            value={form.title}
            onChange={onChange}
            required
          />

          <select
            className="select select-bordered"
            name="type"
            value={form.type}
            onChange={onChange}
          >
            {typeOptions.map(opt => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}{opt.disabled ? " (not allowed)" : ""}
              </option>
            ))}
          </select>

          <select
            className="select select-bordered"
            name="assignedTo"
            value={form.assignedTo}
            onChange={onChange}
            required
          >
            <option value="">Assign to…</option>
            <optgroup label={TYPE_LABEL[form.type]}>
              {assignees.map(a => (
                <option key={a._id} value={a._id}>
                  {a.name} • workload {a.workloadPct}%
                </option>
              ))}
            </optgroup>
          </select>

          <select className="select select-bordered" name="priority" value={form.priority} onChange={onChange}>
            <option value="low">low</option>
            <option value="medium">medium</option>
            <option value="high">high</option>
          </select>

          <select className="select select-bordered" name="status" value={form.status} onChange={onChange}>
            {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          <input
            type="date"
            className="input input-bordered"
            name="dueDate"
            value={form.dueDate}
            onChange={onChange}
            required
          />

          <textarea
            className="textarea textarea-bordered md:col-span-2"
            rows={3}
            name="description"
            placeholder="Description"
            value={form.description}
            onChange={onChange}
          />
          <textarea
            className="textarea textarea-bordered md:col-span-2"
            rows={2}
            name="remarks"
            placeholder="Remarks / Notes"
            value={form.remarks}
            onChange={onChange}
          />

          {chosen && (
            <div className="md:col-span-2">
              <span className={`badge ${wlClass(chosen.workloadPct)}`}>
                {chosen.name} workload: {chosen.workloadPct}%
              </span>
            </div>
          )}

          <div className="md:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Assign"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
