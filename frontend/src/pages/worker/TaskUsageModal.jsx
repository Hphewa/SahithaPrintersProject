// frontend/src/pages/worker/TaskUsageModal.jsx
import { useEffect, useMemo, useState } from "react";
import {
  listRawMaterials,
  getTaskUsage,
  submitTaskUsage,
} from "../../services/api";

/* ---------- Theme (navy / soft / white only) ---------- */
const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";
const WHITE = "#FFFFFF";

/* UI atoms */
const modalOverlay = {
  position: "fixed",
  inset: 0,
  background: "rgba(11,42,107,0.25)", // navy tint
  zIndex: 50,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
};

const card = {
  width: "100%",
  maxWidth: 720,
  background: WHITE,
  borderRadius: 16,
  boxShadow: "0 18px 50px rgba(11,42,107,0.15)",
  border: `1px solid ${SOFT}`,
  padding: 16,
};

const h3 = { margin: 0, fontSize: 18, fontWeight: 800, color: NAVY };

const btn = {
  height: 40,
  padding: "0 16px",
  borderRadius: 999,
  border: `1px solid ${NAVY}`,
  background: WHITE,
  color: NAVY,
  fontWeight: 800,
  cursor: "pointer",
};
const btnPrimary = { ...btn, background: NAVY, color: WHITE };
const btnSm = { ...btn, height: 32, padding: "0 12px" };
const btnSmPrimary = { ...btnPrimary, height: 32, padding: "0 12px" };

const input = {
  height: 40,
  padding: "0 12px",
  borderRadius: 10,
  border: `1px solid ${NAVY}`,
  background: WHITE,
  color: NAVY,
  fontWeight: 600,
  outline: "none",
  width: "100%",
};
const select = { ...input };
const textarea = {
  ...input,
  height: "auto",
  minHeight: 96,
  paddingTop: 10,
  paddingBottom: 10,
  resize: "vertical",
};

function Badge({ children, tone = "ghost" }) {
  const base = {
    display: "inline-flex",
    alignItems: "center",
    height: 26,
    borderRadius: 999,
    padding: "0 10px",
    fontSize: 12,
    fontWeight: 800,
    border: `1px solid ${NAVY}`,
    color: NAVY,
    background: WHITE,
    whiteSpace: "nowrap",
  };
  const muted = tone === "muted" ? { background: SOFT, borderColor: SOFT } : {};
  const solid = tone === "solid" ? { background: NAVY, color: WHITE } : {};
  return <span style={{ ...base, ...muted, ...solid }}>{children}</span>;
}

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
    <div style={modalOverlay}>
      <form style={card} onSubmit={onSubmit}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <h3 style={h3}>{title}</h3>
          <button type="button" style={btnSm} onClick={onClose}>
            Close
          </button>
        </div>

        {loading ? (
          <div style={{ color: NAVY, fontWeight: 800 }}>Loading…</div>
        ) : (
          <>
            {/* Status row */}
            <div style={{ fontSize: 12, color: NAVY, opacity: 0.85, marginBottom: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span>Status:</span>
              <Badge tone={status === "pending" ? "muted" : status === "approved" ? "solid" : "ghost"}>
                {status || "draft"}
              </Badge>
              {locked ? (
                <span style={{ opacity: 0.7 }}>Approved by inventory – edits are locked.</span>
              ) : status === "pending" ? (
                <span style={{ opacity: 0.7 }}>You can update until it is approved.</span>
              ) : null}
            </div>

            {/* Items */}
            <div style={{ display: "grid", gap: 10 }}>
              {items.map((row, idx) => (
                <div key={idx} style={{ display: "grid", gridTemplateColumns: "1fr 140px 40px", gap: 8, alignItems: "center" }}>
                  <select
                    style={select}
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
                    style={input}
                    type="number"
                    min="0"
                    placeholder="Qty"
                    value={row.qty}
                    disabled={locked}
                    onChange={(e) => setItem(idx, { qty: e.target.value })}
                  />

                  <div style={{ textAlign: "right" }}>
                    {!locked && (
                      <button
                        type="button"
                        style={btnSm}
                        onClick={() => removeRow(idx)}
                        title="Remove"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {!locked && (
              <div style={{ marginTop: 8 }}>
                <button type="button" style={btnSm} onClick={addRow}>
                  + Add item
                </button>
              </div>
            )}

            {/* Note */}
            <div style={{ marginTop: 12 }}>
              <label style={{ fontSize: 12, color: NAVY, opacity: 0.8, display: "block", marginBottom: 6 }}>
                Note
              </label>
              <textarea
                style={textarea}
                rows={3}
                value={note}
                disabled={locked}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional remarks about usage"
              />
            </div>

            {/* Actions */}
            <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" style={btn} onClick={onClose}>
                Cancel
              </button>
              <button style={btnPrimary} disabled={saving || locked}>
                {saving ? "Saving…" : "Save usage"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
