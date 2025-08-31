import { useEffect, useState } from "react";
import { listRawMaterials, submitTaskUsage, getTaskUsage } from "../../services/api";

export default function ReportUsageModal({ open, onClose, task, onSaved }) {
  const [materials, setMaterials] = useState([]);
  const [rows, setRows] = useState([{ materialId: "", quantity: "" }]);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErr("");
    (async () => {
      const m = await listRawMaterials();
      setMaterials(m || []);
      // load existing usage if any
      try {
        const u = await getTaskUsage(task?._id);
        if (u?.items?.length) {
          setRows(u.items.map(it => ({ materialId: it.materialId?._id || it.materialId, quantity: it.quantity })));
          setNote(u.note || "");
        } else {
          setRows([{ materialId: "", quantity: "" }]);
          setNote("");
        }
      } catch {}
    })();
  }, [open, task?._id]); // eslint-disable-line

  const addRow = () => setRows(r => [...r, { materialId: "", quantity: "" }]);
  const delRow = (idx) => setRows(r => r.filter((_, i) => i !== idx));
  const change = (idx, key, val) => setRows(r => r.map((x, i) => i === idx ? { ...x, [key]: val } : x));

  async function onSubmit(e) {
    e.preventDefault();
    if (!task?._id) return;
    const items = rows
      .filter(r => r.materialId && r.quantity !== "")
      .map(r => ({ materialId: r.materialId, quantity: Number(r.quantity) || 0 }));

    if (!items.length) return setErr("Add at least one material and quantity.");

    try {
      setBusy(true);
      setErr("");
      await submitTaskUsage(task._id, { items, note });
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
      <div className="bg-base-100 w-full max-w-2xl rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Report Materials – {task?.title}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        {err && <div className="alert alert-error mb-3">{err}</div>}

        <form onSubmit={onSubmit} className="space-y-3">
          <div className="space-y-2">
            {rows.map((r, i) => (
              <div key={i} className="grid grid-cols-12 gap-2">
                <select
                  className="select select-bordered col-span-8"
                  value={r.materialId}
                  onChange={e => change(i, "materialId", e.target.value)}
                >
                  <option value="">Select raw material…</option>
                  {materials.map(m => (
                    <option key={m._id} value={m._id}>
                      {m.name || m.materialName} {m.unit ? `(${m.unit})` : ""}
                    </option>
                  ))}
                </select>
                <input
                  className="input input-bordered col-span-3"
                  placeholder="Qty"
                  value={r.quantity}
                  onChange={e => change(i, "quantity", e.target.value)}
                  type="number"
                  min="0"
                  step="0.01"
                />
                <button type="button" className="btn btn-ghost col-span-1" onClick={() => delRow(i)}>🗑</button>
              </div>
            ))}
            <button type="button" className="btn btn-outline btn-sm" onClick={addRow}>+ Add material</button>
          </div>

          <textarea
            className="textarea textarea-bordered w-full"
            rows={3}
            placeholder="Note (optional)"
            value={note}
            onChange={e => setNote(e.target.value)}
          />

          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save report"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
