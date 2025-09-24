import { useEffect, useMemo, useState } from "react";
import { fetchAssigneesByType, createDeliveryForOrder } from "../../services/api";

const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";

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
    setForm((s) => ({
      ...s,
      assignedTo: "",
      deliveryDate: fmtDateInput(needDate || new Date()),
      address: order?.deliveryAddress || order?.delivery_address || "",
    }));
  }, [open, order, needDate]);

  const chosen = useMemo(
    () => assignees.find((a) => a._id === form.assignedTo) || null,
    [assignees, form.assignedTo]
  );

  const onChange = (e) => setForm((s) => ({ ...s, [e.target.name]: e.target.value }));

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
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center assign-delivery-scope">
      {/* 🔵 Scoped styles: navy/soft/white theme just for this modal */}
      <style>{`
        .assign-delivery-scope .panel {
          background: #ffffff !important;
          border: 1px solid ${SOFT} !important;
          border-radius: 16px !important;
        }
        .assign-delivery-scope .label-text { color: ${NAVY} !important; }

        .assign-delivery-scope .select,
        .assign-delivery-scope .input,
        .assign-delivery-scope .textarea {
          background: #ffffff !important;
          border-color: ${SOFT} !important;
        }
        .assign-delivery-scope .select:focus,
        .assign-delivery-scope .input:focus,
        .assign-delivery-scope .textarea:focus {
          outline: 2px solid ${NAVY}22 !important;
          box-shadow: 0 0 0 3px ${NAVY}14 !important;
        }

        .assign-delivery-scope .btn,
        .assign-delivery-scope .btn-primary {
          background: ${NAVY} !important;
          border-color: ${NAVY} !important;
          color: #ffffff !important;
          border-radius: 9999px !important;
        }
        .assign-delivery-scope .btn-ghost {
          color: ${NAVY} !important;
          background: transparent !important;
          border: none !important;
        }
        .assign-delivery-scope .btn:disabled {
          background: #e8ecf6 !important;
          border-color: #e8ecf6 !important;
          color: #64748b !important;
          cursor: not-allowed !important;
          opacity: 1 !important;
        }
      `}</style>

      <div className="bg-base-100 w-full max-w-2xl rounded-2xl p-6 panel">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold" style={{ color: NAVY }}>
            Assign Delivery – {order?.orderNo}
          </h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        {err && <div className="alert mb-3" style={{ background: `${NAVY}10`, color: NAVY }}>{err}</div>}

        <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="form-control md:col-span-2">
            <span className="label-text">Assign to…</span>
            <select
              className="select select-bordered"
              name="assignedTo"
              value={form.assignedTo}
              onChange={onChange}
              required
            >
              <option value="">Assign to…</option>
              <optgroup label="Delivery">
                {assignees.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name} • workload {a.workloadPct ?? 0}%
                  </option>
                ))}
              </optgroup>
            </select>
          </label>

          <label className="form-control">
            <span className="label-text">Delivery date</span>
            <input
              type="date"
              className="input input-bordered"
              name="deliveryDate"
              value={form.deliveryDate}
              onChange={onChange}
              required
            />
          </label>

          <label className="form-control">
            <span className="label-text">Address</span>
            <input
              className="input input-bordered"
              name="address"
              placeholder="Delivery address"
              value={form.address}
              onChange={onChange}
              required
            />
          </label>

          <label className="form-control md:col-span-2">
            <span className="label-text">Note (optional)</span>
            <textarea
              className="textarea textarea-bordered"
              rows={3}
              name="note"
              placeholder="Note (optional)"
              value={form.note}
              onChange={onChange}
            />
          </label>

          <div className="md:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Saving…" : "Assign"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
