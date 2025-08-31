import { useEffect, useMemo, useState } from "react";
import { fetchAssigneesByType, createDeliveryForOrder } from "../../services/api";

function fmtDateInput(d) {
  if (!d) return "";
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return "";
  const yyyy = x.getFullYear();
  const mm = String(x.getMonth() + 1).padStart(2, "0");
  const dd = String(x.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function AssignDeliveryModal({ open, onClose, order, needDate, onCreated }) {
  const [assignees, setAssignees] = useState([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    assignedTo: "",
    deliveryDate: "",
    address: "",
    note: "",
  });

  useEffect(() => {
    if (!open) return;
    setErr("");
    (async () => {
      const rows = await fetchAssigneesByType("delivery");
      setAssignees(rows || []);
    })();
    setForm(s => ({
      ...s,
      assignedTo: "",
      deliveryDate: fmtDateInput(needDate || new Date()),
      address: (order?.deliveryAddress || order?.delivery_address || ""),
    }));
  }, [open, order, needDate]);

  const chosen = useMemo(
    () => assignees.find(a => a._id === form.assignedTo) || null,
    [assignees, form.assignedTo]
  );

  const onChange = (e) => setForm(s => ({ ...s, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    if (!order?._id) return;
    if (!form.assignedTo) return setErr("Choose a delivery person.");
    if (!form.deliveryDate) return setErr("Pick a delivery date.");

    try {
      setBusy(true);
      setErr("");
      await createDeliveryForOrder(order._id, {
        assignedTo: form.assignedTo,
        deliveryDate: form.deliveryDate,
        address: form.address,
        note: form.note,
      });
      onClose?.();
      onCreated?.(); // parent will redirect to Delivery Orders
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
      <div className="bg-base-100 w-full max-w-2xl rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Assign Delivery – {order?.orderNo}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        {err && <div className="alert alert-error mb-3">{err}</div>}

        <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <select
            className="select select-bordered md:col-span-2"
            name="assignedTo"
            value={form.assignedTo}
            onChange={onChange}
            required
          >
            <option value="">Assign to…</option>
            <optgroup label="Delivery">
              {assignees.map(a => (
                <option key={a._id} value={a._id}>
                  {a.name} • workload {a.workloadPct ?? 0}%
                </option>
              ))}
            </optgroup>
          </select>

          <input
            type="date"
            className="input input-bordered"
            name="deliveryDate"
            value={form.deliveryDate}
            onChange={onChange}
            required
          />

          <input
            className="input input-bordered"
            name="address"
            placeholder="Delivery address"
            value={form.address}
            onChange={onChange}
            required
          />

          <textarea
            className="textarea textarea-bordered md:col-span-2"
            rows={3}
            name="note"
            placeholder="Note (optional)"
            value={form.note}
            onChange={onChange}
          />

          <div className="md:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Assign"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
