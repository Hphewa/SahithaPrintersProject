// frontend/src/pages/worker/TaskUsageModal.jsx
import { useEffect, useMemo, useState } from "react";
import {
  listRawMaterials,
  getTaskUsage,
  submitTaskUsage,
} from "../../services/api";

export default function TaskUsageModal({ open, task, onClose, onSaved }) {
  const [materials, setMaterials] = useState([]);
  const [items, setItems] = useState([{ material: "", qty: "" }]);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("draft"); // pending|approved|rejected|draft
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const locked = status === "approved"; // cannot edit after approval

  useEffect(() => {
    if (!open || !task?._id) return;
    (async () => {
      setLoading(true);
      try {
        // ✅ load materials for dropdown (this already returns an array)
        const mres = await listRawMaterials();
        const list = Array.isArray(mres) ? mres : (mres?.data || []);
        setMaterials(list);

        // load existing usage (if any)
        const existing = await getTaskUsage(task._id); // may be null
        if (existing) {
          setItems(
            (existing.items || []).map((it) => ({
              material: it.material?._id || it.material,
              qty: it.qty,
            }))
          );
          setNote(existing.note || "");
          setStatus(existing.status || "pending");
        } else {
          setItems([{ material: "", qty: "" }]);
          setNote("");
          setStatus("draft");
        }
      } catch (e) {
        alert(e?.response?.data?.message || e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [open, task?._id]);

  function setItem(i, patch) {
    setItems((arr) => arr.map((row, idx) => (idx === i ? { ...row, ...patch } : row)));
  }
  function addRow() {
    setItems((arr) => [...arr, { material: "", qty: "" }]);
  }
  function removeRow(i) {
    setItems((arr) => arr.filter((_, idx) => idx !== i));
  }

  const cleanItems = useMemo(
    () => items.filter((r) => r.material && Number(r.qty) > 0),
    [items]
  );

  async function onSubmit(e) {
    e.preventDefault();
    if (!task?._id) return;
    if (!cleanItems.length) return alert("Add at least one material with a quantity > 0.");

    try {
      setSaving(true);
      await submitTaskUsage(task._id, {
        items: cleanItems.map((r) => ({ material: r.material, qty: Number(r.qty) })),
        note,
      });
      onSaved && onSaved();
      onClose();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  const title = `Material Usage for ${task?.title || "Task"}`;

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <form className="bg-white rounded-lg w-full max-w-2xl p-4" onSubmit={onSubmit}>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        {loading ? (
          <div>Loading…</div>
        ) : (
          <>
            <div className="text-xs text-gray-600 mb-3">
              Status:{" "}
              <span
                className={`badge ${
                  status === "approved"
                    ? "badge-success"
                    : status === "rejected"
                    ? "badge-warning"
                    : status === "pending"
                    ? "badge-info"
                    : "badge-ghost"
                }`}
              >
                {status || "draft"}
              </span>
              {locked && (
                <span className="ml-2 text-red-600">
                  Approved by inventory – edits are locked.
                </span>
              )}
              {!locked && status === "pending" && (
                <span className="ml-2">You can update until it is approved.</span>
              )}
            </div>

            <div className="space-y-2">
              {items.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-8">
                    <select
                      className="select select-bordered w-full"
                      value={row.material}
                      disabled={locked}
                      onChange={(e) => setItem(idx, { material: e.target.value })}
                    >
                      <option value="">-- select material --</option>
                      {materials.map((m) => (
                        <option key={m._id} value={m._id}>
                          {m.materialId} — {m.name} ({m.uom})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3">
                    <input
                      className="input input-bordered w-full"
                      type="number"
                      min="0"
                      placeholder="Qty"
                      value={row.qty}
                      disabled={locked}
                      onChange={(e) => setItem(idx, { qty: e.target.value })}
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    {!locked && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => removeRow(idx)}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {!locked && (
              <div className="mt-2">
                <button type="button" className="btn btn-sm" onClick={addRow}>
                  + Add item
                </button>
              </div>
            )}

            <div className="mt-3">
              <label className="text-xs block mb-1">Note</label>
              <textarea
                className="textarea textarea-bordered w-full"
                rows={3}
                value={note}
                disabled={locked}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional remarks about usage"
              />
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={saving || locked}>
                {saving ? "Saving…" : "Save usage"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
