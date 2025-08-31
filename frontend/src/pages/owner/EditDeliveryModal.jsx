import { useEffect, useMemo, useState } from "react";
import { fetchAssigneesByType, updateDelivery } from "../../services/api";

function fmtDateInput(d) {
  if (!d) return "";
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return "";
  const yyyy = x.getFullYear();
  const mm = String(x.getMonth() + 1).padStart(2, "0");
  const dd = String(x.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function EditDeliveryModal({ open, onClose, delivery, onSaved }) {
  const [assignees, setAssignees] = useState([]);
  const [form, setForm] = useState({ assignedTo: "", deliveryDate: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErr("");
    (async () => {
      const rows = await fetchAssigneesByType("delivery");
      setAssignees(rows || []);
    })();
    setForm({
      assignedTo: delivery?.assignedTo?._id || "",
      deliveryDate: fmtDateInput(delivery?.deliveryDate) || fmtDateInput(new Date()),
    });
  }, [open, delivery?._id]); // eslint-disable-line

  const chosen = useMemo(
    () => assignees.find(a => a._id === form.assignedTo) || null,
    [assignees, form.assignedTo]
  );

  const onChange = (e) => setForm(s => ({ ...s, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    if (!delivery?._id) return;
    if ((delivery?.status || "") !== "assigned") {
      return setErr("You can edit only while status is 'assigned'.");
    }
    if (!form.assignedTo) return setErr("Choose a delivery person.");
    if (!form.deliveryDate) return setErr("Pick a delivery date.");

    try {
      setBusy(true);
      setErr("");
      await updateDelivery(delivery._id, {
        assignedTo: form.assignedTo,
        deliveryDate: form.deliveryDate,
      });
      onSaved?.();
      onClose?.();
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
      <div className="bg-base-100 w-full max-w-xl rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Edit Delivery – {delivery?.orderId?.orderNo}</h3>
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

          <div className="md:col-span-2 flex items-center justify-between">
            {chosen ? (
              <span className="text-sm opacity-80">
                Selected: <b>{chosen.name}</b> ({chosen.worker_role || "delivery"}) – workload {chosen.workloadPct ?? 0}%
              </span>
            ) : <span/>}
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
              <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
            </div>
          </div>
        </form>

        {(delivery?.status !== "assigned") && (
          <div className="alert alert-warning mt-3">
            You can only edit while the delivery is <b>assigned</b>.
          </div>
        )}
      </div>
    </div>
  );
}
