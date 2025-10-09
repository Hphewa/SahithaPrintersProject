// frontend/src/pages/worker/TaskUsageModal.jsx
import { useEffect, useMemo, useState } from "react";
import {
  listRawMaterials,
  getTaskUsage,
  submitTaskUsage,
} from "../../services/api";

/** Brand colors (used via CSS vars in className) */
const NAVY = "#0B2A6B";

/* ---------- Small UI atoms (Tailwind) ---------- */
function Badge({ children, tone = "ghost" }) {
  const base = "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium";
  const styles =
    tone === "solid"
      ? `bg-[${NAVY}] text-white`
      : tone === "muted"
      ? "bg-slate-50 text-[color:var(--navy)] border border-slate-200"
      : "bg-white text-[color:var(--navy)] border border-slate-200";
  return <span className={`${base} ${styles}`} style={{["--navy"]: NAVY}}>{children}</span>;
}
function Btn({ children, onClick, type="button", variant="primary", size="md", disabled }) {
  const sizes = { sm:"h-8 px-3 text-sm", md:"h-9 px-4 text-sm", lg:"h-10 px-5 text-base" }[size];
  const base = `inline-flex items-center gap-2 rounded-full font-medium transition
                focus:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(11,42,107,.14)]
                disabled:opacity-50 disabled:cursor-not-allowed ${sizes}`;
  const variants = {
    primary: `${base} text-white bg-[${NAVY}] hover:bg-[#0A245E]`,
    outline: `${base} text-[${NAVY}] border border-[${NAVY}] bg-white hover:bg-slate-50`,
    soft:    `${base} text-[${NAVY}] border border-slate-200 bg-slate-50 hover:bg-slate-100`,
    danger:  `${base} text-rose-600 border border-rose-400 bg-white hover:bg-rose-50`,
  };
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={variants[variant]} style={{["--navy"]: NAVY}}>
      {children}
    </button>
  );
}

/* ---------- Component ---------- */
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
        const mres = await listRawMaterials();
        const list = Array.isArray(mres) ? mres : mres?.data || [];
        setMaterials(list);

        const existing = await getTaskUsage(task._id);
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(11,42,107,0.25)] p-4"
      style={{["--navy"]: NAVY}}
      onClick={(e)=>{ if(e.target===e.currentTarget) onClose?.(); }}
    >
      <form
        onSubmit={onSubmit}
        className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl"
      >
        {/* Header */}
        <div className="mb-2 flex items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-lg font-semibold text-[var(--navy)]">{title}</h3>
            <p className="mt-0.5 text-xs text-slate-500">Record the materials used for this task.</p>
          </div>
          <Btn variant="soft" size="sm" onClick={onClose}>Close</Btn>
        </div>
        <div className="border-b border-slate-200" />

        {/* Body */}
        {loading ? (
          <div className="py-6 text-center text-[var(--navy)]">
            <div className="mx-auto mb-2 h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-[var(--navy)]" />
            <div className="font-medium">Loading…</div>
          </div>
        ) : (
          <div className="pt-3">
            {/* Status row */}
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-500">Status:</span>
              <Badge tone={status === "approved" ? "solid" : status === "pending" ? "muted" : "ghost"}>
                {status || "draft"}
              </Badge>
              {locked ? (
                <span className="text-slate-500">Approved by inventory — edits are locked.</span>
              ) : status === "pending" ? (
                <span className="text-slate-500">You can update until it is approved.</span>
              ) : null}
            </div>

            {/* Items */}
            <div className="grid gap-2">
              {items.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-[1fr_140px_44px] items-center gap-2 rounded-xl border border-slate-200 bg-white p-2"
                >
                  <select
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-[var(--navy)] outline-none focus:ring-4 focus:ring-[rgba(11,42,107,.14)] disabled:bg-slate-50"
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

                  <input
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-[var(--navy)] outline-none focus:ring-4 focus:ring-[rgba(11,42,107,.14)] disabled:bg-slate-50"
                    type="number"
                    min="0"
                    placeholder="Qty"
                    value={row.qty}
                    disabled={locked}
                    onChange={(e) => setItem(idx, { qty: e.target.value })}
                  />

                  <div className="text-right">
                    {!locked && (
                      <Btn variant="danger" size="sm" onClick={() => removeRow(idx)} title="Remove">
                        ✕
                      </Btn>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {!locked && (
              <div className="mt-2">
                <Btn variant="soft" size="sm" onClick={addRow}>+ Add item</Btn>
              </div>
            )}

            {/* Note */}
            <div className="mt-4">
              <label className="mb-1 block text-xs text-slate-500">Note</label>
              <textarea
                rows={3}
                className="min-h-[96px] w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-[var(--navy)] outline-none focus:ring-4 focus:ring-[rgba(11,42,107,.14)] disabled:bg-slate-50"
                value={note}
                disabled={locked}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional remarks about usage"
              />
            </div>

            {/* Actions */}
            <div className="mt-4 flex items-center justify-end gap-2">
              <Btn variant="outline" onClick={onClose}>Cancel</Btn>
              <Btn type="submit" variant="primary" disabled={saving || locked}>
                {saving ? "Saving…" : "Save usage"}
              </Btn>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
