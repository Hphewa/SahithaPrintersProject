// frontend/src/pages/owner/AssignTaskModal.jsx
import { useEffect, useMemo, useState } from "react";
import {
  fetchAssigneesByType,
  createTaskForOrder,
  listTasksByOrder,
} from "../../services/api";

/* -------------------- palette -------------------- */
const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";
const WHITE = "#FFFFFF";
const RED  = "#DC2626";

const STATUSES = ["assigned", "in_progress", "blocked", "done", "cancelled"];
const TYPE_LABEL = { designing: "Designers", printing: "Workers", delivery: "Delivery" };

function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
function normDate(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }

// Force a stable ISO at local midnight (avoids timezone surprises)
function toLocalMidnightISO(yyyyMmDd) {
  // yyyyMmDd from <input type="date"> is in "YYYY-MM-DD"
  const [y, m, d] = (yyyyMmDd || "").split("-").map((n) => parseInt(n, 10));
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d, 0, 0, 0, 0); // local midnight
  return dt.toISOString();
}

export default function AssignTaskModal({
  open,
  onClose,
  order,
  onCreated,
  needDate,
  presetType,
}) {
  const [assignees, setAssignees] = useState([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasDesigning, setHasDesigning] = useState(false);
  const [designDone, setDesignDone] = useState(false);

  const allowDelivery =
    (order?.status || "").toLowerCase() === "ready" &&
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

  // Load existing tasks for gating (only one designing allowed; printing after design done)
  async function loadGates() {
    if (!order?._id) return;
    const items = await listTasksByOrder(order._id);
    const d = items.find((t) => t.type === "designing");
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
    setForm((s) => ({
      ...s,
      title: s.title || `Task for ${order?.orderNo || ""}`.trim(),
      type: initialType,
      assignedTo: "",
      dueDate: "",
      status: "assigned",
    }));
    loadGates();
    loadAssignees(initialType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    loadAssignees(form.type);
    setForm((s) => ({ ...s, assignedTo: "" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.type]);

  const chosen = useMemo(
    () => assignees.find((a) => a._id === form.assignedTo) || null,
    [assignees, form.assignedTo]
  );

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  };

  /* -------------------- Validation (overdue-friendly) -------------------- */
  const isOrderOverdue = useMemo(() => {
    if (!needDate) return false;
    return normDate(needDate) < startOfToday();
  }, [needDate]);

  function validateDateWindow() {
    const due = normDate(form.dueDate);
    const today = startOfToday();
    if (Number.isNaN(due.getTime())) return "Please pick a valid due date.";
    if (due < today) return "Due date cannot be in the past.";

    // Enforce <= needDate ONLY when order is not overdue
    if (!isOrderOverdue && (form.type === "designing" || form.type === "printing")) {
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

    // Overdue & picking a date after original need date? Ask user to confirm.
    if (
      isOrderOverdue &&
      needDate &&
      (form.type === "designing" || form.type === "printing") &&
      normDate(form.dueDate) > normDate(needDate)
    ) {
      const ok = window.confirm(
        "This order's need date has already passed. You're setting a due date after the original need date. Continue?"
      );
      if (!ok) return;
    }

    if (chosen?.workloadPct >= 80) {
      const ok = window.confirm(
        `Warning: ${chosen.name} is at ${chosen.workloadPct}% workload. Continue?`
      );
      if (!ok) return;
    }

    try {
      setBusy(true);
      setErr("");

      const dueISO = toLocalMidnightISO(form.dueDate);
      if (!dueISO) return setErr("Please pick a valid due date.");

      // IMPORTANT: Send an override flag so the backend can relax its check when overdue
      const payload = {
        ...form,
        status: "assigned",
        dueDate: dueISO,
        relaxNeedDate: isOrderOverdue ? true : undefined, // backend can key off this
      };

      await createTaskForOrder(order._id, payload);

      onCreated?.();
      onClose();
      setForm((s) => ({ ...s, description: "", remarks: "", assignedTo: "" }));
    } catch (e2) {
      // Always show the backend error clearly
      const msg =
        e2?.response?.data?.message ||
        e2?.message ||
        "Failed to create the task.";
      setErr(msg);
      alert(msg);
      console.error("createTaskForOrder failed:", e2);
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  // Type options:
  // - Before READY: designing + printing (printing disabled until design is done)
  // - At READY + delivery mode: allow delivery
  const typeOptions = [
    { value: "designing", label: "designing", disabled: hasDesigning },
    { value: "printing", label: "printing", disabled: !designDone },
    ...(allowDelivery ? [{ value: "delivery", label: "delivery", disabled: false }] : []),
  ];

  /* -------------------- styles -------------------- */
  const overlay = {
    position: "fixed",
    inset: 0,
    background: "rgba(11,42,107,0.45)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 50,
  };
  const card = {
    background: WHITE,
    width: "100%",
    maxWidth: 760,
    borderRadius: 18,
    boxShadow: "0 20px 60px rgba(11,42,107,0.18)",
    border: `1px solid ${SOFT}`,
  };
  const header = {
    padding: "16px 18px",
    borderBottom: `1px solid ${SOFT}`,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  };
  const title = { margin: 0, color: NAVY, fontWeight: 700, fontSize: 18 };
  const body = { padding: 18, background: SOFT, borderBottomLeftRadius: 18, borderBottomRightRadius: 18 };
  const grid = { display: "grid", gridTemplateColumns: "1fr", gap: 12 };
  const gridMd = { display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 12, rowGap: 12 };

  const label = { fontSize: 12, color: NAVY, opacity: 0.75, marginBottom: 6 };
  const inputBase = {
    width: "100%",
    padding: "10px 12px",
    border: `1px solid ${NAVY}`,
    borderRadius: 10,
    background: WHITE,
    color: NAVY,
    fontWeight: 600,
  };
  const textareaBase = { ...inputBase, borderRadius: 12, minHeight: 72, resize: "vertical" };
  const btn = { padding: "10px 14px", borderRadius: 10, fontWeight: 700, cursor: "pointer" };
  const btnGhost = { ...btn, background: WHITE, border: `1px solid ${NAVY}`, color: NAVY };
  const btnPrimary = { ...btn, background: NAVY, border: `1px solid ${NAVY}`, color: WHITE, opacity: busy ? 0.7 : 1 };
  const errBox = {
    marginBottom: 12, padding: "10px 12px", borderRadius: 10,
    background: WHITE, border: `1px solid ${NAVY}`, color: NAVY, fontWeight: 600,
  };

  const workloadWrap = {
    background: WHITE, border: `1px solid ${SOFT}`, borderRadius: 12,
    padding: 10, display: "flex", alignItems: "center", gap: 12,
  };
  const barOuter = { flex: 1, height: 8, background: SOFT, borderRadius: 999, overflow: "hidden" };
  const barInner = (pct) => ({ height: "100%", width: `${Math.min(100, Math.max(0, pct))}%`, background: NAVY });

  // Show need-date tip only when NOT overdue and it applies
  const showNeedDateHint =
    !isOrderOverdue &&
    needDate &&
    (form.type === "designing" || form.type === "printing");

  return (
    <div style={overlay}>
      <div style={card}>
        {/* Header */}
        <div style={header}>
          <h3 style={title}>Assign Task – {order?.orderNo}</h3>
          <button onClick={onClose} style={btnGhost}>✕ Close</button>
        </div>

        {/* Body */}
        <div style={body}>
          {isOrderOverdue && (
            <div
              style={{
                background: "#FEF2F2",
                border: "1px solid #FECACA",
                color: RED,
                padding: "8px 10px",
                borderRadius: 10,
                marginBottom: 12,
                fontWeight: 600,
              }}
            >
              ⚠ The quotation need date for this order has already passed. You can still assign a task with a new due date (from today onwards).
            </div>
          )}

          {err ? <div style={errBox}>{err}</div> : null}

          <form onSubmit={onSubmit}>
            <div style={{ ...grid, gap: 16 }}>
              <div style={gridMd}>
                <div>
                  <div style={label}>Title</div>
                  <input
                    style={inputBase}
                    name="title"
                    placeholder="Task title"
                    value={form.title}
                    onChange={onChange}
                    required
                  />
                </div>

                <div>
                  <div style={label}>Type</div>
                  <select style={inputBase} name="type" value={form.type} onChange={onChange}>
                    {typeOptions.map((opt) => (
                      <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                        {opt.label}{opt.disabled ? " (not allowed)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div style={label}>Assign to</div>
                  <select
                    style={inputBase}
                    name="assignedTo"
                    value={form.assignedTo}
                    onChange={onChange}
                    required
                  >
                    <option value="">Select…</option>
                    <optgroup label={TYPE_LABEL[form.type]}>
                      {assignees.map((a) => (
                        <option key={a._id} value={a._id}>
                          {a.name} • workload {a.workloadPct}%
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <div style={label}>Priority</div>
                  <select style={inputBase} name="priority" value={form.priority} onChange={onChange}>
                    <option value="low">low</option>
                    <option value="medium">medium</option>
                    <option value="high">high</option>
                  </select>
                </div>

                <div>
                  <div style={label}>Status</div>
                  <select
                    style={inputBase}
                    name="status"
                    value={form.status}
                    onChange={onChange}
                    disabled
                    title="Status is fixed to 'assigned' when creating a task"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s} disabled={s !== "assigned"}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div style={label}>Due date</div>
                  {showNeedDateHint && (
                    <div style={{ fontSize: 12, color: NAVY, opacity: 0.6, marginBottom: 4 }}>
                      Due date must be on or before the quotation need date ({new Date(needDate).toLocaleDateString()}).
                    </div>
                  )}
                  <input
                    type="date"
                    style={inputBase}
                    name="dueDate"
                    value={form.dueDate}
                    onChange={onChange}
                    required
                  />
                </div>
              </div>

              <div>
                <div style={label}>Description</div>
                <textarea
                  style={textareaBase}
                  rows={3}
                  name="description"
                  placeholder="Description"
                  value={form.description}
                  onChange={onChange}
                />
              </div>

              <div>
                <div style={label}>Remarks / Notes</div>
                <textarea
                  style={textareaBase}
                  rows={2}
                  name="remarks"
                  placeholder="Remarks / Notes"
                  value={form.remarks}
                  onChange={onChange}
                />
              </div>

              {chosen && (
                <div style={workloadWrap}>
                  <div style={{ color: NAVY, fontWeight: 700 }}>{chosen.name}</div>
                  <div style={{ color: NAVY, opacity: 0.7, minWidth: 90 }}>
                    {chosen.workloadPct}% workload
                  </div>
                  <div style={barOuter}>
                    <div style={barInner(chosen.workloadPct)} />
                  </div>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button type="button" onClick={onClose} style={btnGhost}>
                  Cancel
                </button>
                <button style={btnPrimary} disabled={busy}>
                  {busy ? "Saving…" : "Assign"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
