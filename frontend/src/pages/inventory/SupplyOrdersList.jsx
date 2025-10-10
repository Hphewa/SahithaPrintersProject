// frontend/src/pages/inventory/SupplyOrdersList.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listSupplyOrders,
  deleteSupplyOrder,
  updateSupplyOrder,
  receiveSupplyOrder,
} from "../../services/api";
import { Link } from "react-router-dom";

/** Theme tokens (same palette used elsewhere) */
const THEME = {
  bgSoft: "#F3F5F8",
  navy: "#0B1F44",
  navySoft: "#102a5c",
  border: "#E9EDF1",
  // extras just for filters/table header
  chipText: "#0F172A",
  chipBorder: "#D8DFE8",
  thBg: "#0B2A6B",
  thText: "#FFFFFF",
};

/* ---------- Small helpers ---------- */
function formatDate(d) {
  if (!d) return "—";
  try {
    const dt = new Date(d);
    return dt.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" });
  } catch {
    return "—";
  }
}

/** Normalize BE statuses so `approved` shows/acts as `confirmed` */
function normalizeStatus(s) {
  const k = String(s || "").toLowerCase();
  if (k === "approved") return "confirmed";
  return k;
}

const STATUS_COLORS = {
  pending:   { bg: "#FFF7ED", text: "#9A3412" },  // amber
  confirmed: { bg: "#E0F2FE", text: "#075985" },  // sky
  delivered: { bg: "#EEF2FF", text: "#3730A3" },  // indigo
  received:  { bg: "#ECFDF5", text: "#065F46" },  // emerald
  cancelled: { bg: "#FEF2F2", text: "#991B1B" },  // rose
  default:   { bg: "#F3F4F6", text: "#374151" },  // gray
};

function StatusPill({ status }) {
  const s = normalizeStatus(status);
  const c = STATUS_COLORS[s] || STATUS_COLORS.default;
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{ background: c.bg, color: c.text }}
    >
      {s ? s[0].toUpperCase() + s.slice(1) : "—"}
    </span>
  );
}

/** Filter chip styles (distinct colors) */
const FILTERS = [
  { key: "all",        label: "All",        bg: "#FFFFFF" , sel: "#E2E8F0" },
  { key: "pending",    label: "Pending",    bg: "#FFF7ED" , sel: "#FDEAD7" },
  { key: "confirmed",  label: "Confirmed",  bg: "#E0F2FE" , sel: "#CAE9FD" },
  { key: "delivered",  label: "Delivered",  bg: "#EEF2FF" , sel: "#E0E7FF" },
  { key: "received",   label: "Received",   bg: "#ECFDF5" , sel: "#D1FAE5" },
  { key: "cancelled",  label: "Cancelled",  bg: "#FEF2F2" , sel: "#FEE2E2" },
];

/* =======================================================
   Modern Supply Orders List
   ======================================================= */
export default function SupplyOrdersList() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // edit modal state
  const [editItem, setEditItem] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const data = await listSupplyOrders({ page: 1, limit: 100 });
      if (Array.isArray(data)) {
        setRows(data);
      } else {
        setRows(data.data || []);
        setMeta(data.meta || { page: 1, pages: 1 });
      }
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (statusFilter === "all") return true;
        return normalizeStatus(r.status) === statusFilter;
      })
      .filter((r) => {
        if (!t) return true;
        return [
          r.material?.materialId,
          r.material?.name,
          r.material?.category,
          r.supplier?.name,
          r.supplier?.company_name,
          r.orderedBy?.usermail,
          normalizeStatus(r.status),
        ]
          .filter(Boolean)
          .some((x) => String(x).toLowerCase().includes(t));
      });
  }, [rows, q, statusFilter]);

  const openEdit = (row) => {
    setEditItem({
      _id: row._id,
      quantity: row.quantity,
      needDate: row.needDate ? String(row.needDate).slice(0, 10) : "",
      note: row.note || "",
      status: normalizeStatus(row.status),
      material: row.material,
      supplier: row.supplier,
      orderedBy: row.orderedBy,
      createdAt: row.createdAt,
      supplierEtaDate: row.supplierEtaDate || null,
      receivedQty: row.receivedQty || 0,
    });
  };
  const closeEdit = () => {
    setEditItem(null);
    setSaving(false);
  };
  const onEditChange = (e) => {
    const { name, value } = e.target;
    setEditItem((s) => ({ ...s, [name]: value }));
  };
  const onSaveEdit = async (e) => {
    e.preventDefault();
    if (!editItem) return;
    setSaving(true);
    try {
      const payload = {
        quantity: Number(editItem.quantity),
        note: editItem.note,
        needDate: editItem.needDate || undefined,
      };
      await updateSupplyOrder(editItem._id, payload);
      await load();
      closeEdit();
    } catch (e2) {
      alert(e2?.response?.data?.message || e2.message);
      setSaving(false);
    }
  };

  // Receive (partial or full)
  const markReceived = async (row) => {
    const remaining = Math.max(0, (row.quantity || 0) - (row.receivedQty || 0));
    if (remaining <= 0) return alert("Nothing left to receive.");
    const input = prompt(`Receive how many? (remaining ${remaining})`, String(remaining));
    const qty = Number(input);
    if (!qty || qty <= 0) return;
    try {
      await receiveSupplyOrder(row._id, { qty, uom: row.material?.uom, note: "UI receipt" });
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };

  const onDelete = async (row) => {
    if (!window.confirm("Delete this supply order?")) return;
    try {
      await deleteSupplyOrder(row._id);
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };

  const showMarkReceived = (status) => normalizeStatus(status) === "delivered";
  const isLocked = (status) => {
    const s = normalizeStatus(status);
    return s === "received" || s === "cancelled";
  };

  return (
    <div style={{ background: THEME.bgSoft, minHeight: "100vh" }}>
      {/* Header */}
      <div
        className="w-full"
        style={{
          background: `linear-gradient(90deg, ${THEME.navy} 0%, ${THEME.navySoft} 100%)`,
          color: "#fff",
        }}
      >
        <div className="mx-auto px-6 py-6" style={{ width: "98vw", maxWidth: 1440 }}>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Raw Material Orders</h1>
              <p className="text-sm opacity-80">Create, view, update, and manage supply orders.</p>
            </div>
            <Link
              className="rounded-lg px-4 py-2 text-sm font-medium shadow-sm"
              style={{ background: "rgba(255,255,255,0.15)" }}
              to="/inventory/supply-orders/new"
            >
              + Place new order
            </Link>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto px-6 py-6" style={{ width: "98vw", maxWidth: 1440 }}>
        {/* Controls bar */}
        <div
          className="rounded-2xl p-4 mb-4 flex flex-col md:flex-row md:items-center gap-3"
          style={{ background: "#fff", border: `1px solid ${THEME.border}` }}
        >
          <div className="flex-1">
            <div className="relative">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by material • supplier • email • status…"
                className="w-full rounded-xl px-10 py-2.5 border focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                style={{ borderColor: THEME.border }}
              />
              <svg
                width="18"
                height="18"
                className="absolute left-3 top-1/2 -translate-y-1/2 opacity-60"
                viewBox="0 0 24 24"
                fill="none"
              >
                <path
                  d="M21 21l-4.3-4.3M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15z"
                  stroke="#334155"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>

          {/* Quick filters with distinct colors */}
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((f) => {
              const selected = statusFilter === f.key;
              return (
                <button
                  key={f.key}
                  onClick={() => setStatusFilter(f.key)}
                  className="rounded-full px-3 py-1 text-sm font-medium"
                  style={{
                    background: selected ? f.sel : f.bg,
                    color: THEME.chipText,
                    border: `1px solid ${THEME.chipBorder}`,
                  }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Errors */}
        {err && (
          <div
            className="mb-4 rounded-lg px-4 py-3 text-sm"
            style={{ background: "#fff1f2", border: "1px solid #fecdd3", color: "#881337" }}
          >
            {err}
          </div>
        )}

        {/* Table / Empty / Loading */}
        {loading ? (
          <div className="rounded-2xl p-6 text-gray-600" style={{ background: "#fff", border: `1px solid ${THEME.border}` }}>
            Loading…
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl p-6 text-gray-600" style={{ background: "#fff", border: `1px solid ${THEME.border}` }}>
            No orders found.
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block rounded-2xl overflow-hidden" style={{ border: `1px solid ${THEME.border}`, background: "#fff" }}>
              <table className="min-w-full text-sm">
                <thead style={{ background: THEME.thBg, color: THEME.thText }}>
                  <tr className="text-left">
                    <th className="px-4 py-3">Material</th>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3">Qty</th>
                    <th className="px-4 py-3">Need by</th>
                    <th className="px-4 py-3">Supplier ETA</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Ordered by</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r, i) => {
                    const canReceive = showMarkReceived(r.status);
                    const locked = isLocked(r.status);
                    const remaining = Math.max(0, (r.quantity || 0) - (r.receivedQty || 0));
                    return (
                      <tr key={r._id} className={i % 2 ? "" : "bg-[rgba(243,245,248,0.4)]"}>
                        <td className="px-4 py-3 align-top">
                          <div className="font-medium">{r.material?.name}</div>
                          <div className="text-[12px] text-gray-500">
                            {r.material?.materialId} • {r.material?.category}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div>{r.supplier?.name}</div>
                          <div className="text-[12px] text-gray-500">{r.supplier?.company_name}</div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          {r.quantity}
                          {r.receivedQty > 0 && (
                            <div className="text-[12px] text-gray-500">
                              received {r.receivedQty} • left {remaining}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top">{formatDate(r.needDate)}</td>
                        <td className="px-4 py-3 align-top">{formatDate(r.supplierEtaDate)}</td>
                        <td className="px-4 py-3 align-top">
                          <div className="flex items-center gap-2">
                            <StatusPill status={r.status} />
                            {canReceive && (
                              <button
                                className="rounded-lg px-2 py-1 text-xs font-medium"
                                style={{ border: `1px solid ${THEME.border}` }}
                                onClick={() => markReceived(r)}
                                title="Mark this order as received (partial or full)"
                              >
                                Mark received
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">{r.orderedBy?.usermail}</td>
                        <td className="px-4 py-3 align-top">
                          <div className="flex gap-2 justify-end">
                            <Link
                              className="rounded-lg px-3 py-1.5 text-sm"
                              style={{ border: `1px solid ${THEME.border}` }}
                              to={`/inventory/supply-orders/${r._id}`}
                            >
                              View
                            </Link>
                            <button
                              className="rounded-lg px-3 py-1.5 text-sm"
                              style={{ background: THEME.navy, color: "#fff", opacity: locked ? 0.5 : 1 }}
                              onClick={() => openEdit(r)}
                              disabled={locked}
                            >
                              Edit
                            </button>
                            <button
                              className="rounded-lg px-3 py-1.5 text-sm"
                              style={{ background: "#ef4444", color: "#fff", opacity: locked ? 0.5 : 1 }}
                              onClick={() => onDelete(r)}
                              disabled={locked}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden space-y-3">
              {filtered.map((r) => {
                const canReceive = showMarkReceived(r.status);
                const locked = isLocked(r.status);
                const remaining = Math.max(0, (r.quantity || 0) - (r.receivedQty || 0));
                return (
                  <div
                    key={r._id}
                    className="rounded-2xl p-4"
                    style={{ background: "#fff", border: `1px solid ${THEME.border}` }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-semibold">{r.material?.name}</div>
                        <div className="text-xs text-gray-500">
                          {r.material?.materialId} • {r.material?.category}
                        </div>
                        <div className="mt-2 text-sm">
                          <span className="font-medium">Supplier:</span> {r.supplier?.name}
                          <div className="text-xs text-gray-500">{r.supplier?.company_name}</div>
                        </div>
                      </div>
                      <StatusPill status={r.status} />
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-3 text-sm">
                      <div>
                        <div className="text-gray-500 text-xs">Qty</div>
                        <div>
                          {r.quantity}
                          {r.receivedQty > 0 && (
                            <span className="text-xs text-gray-500"> (rcv {r.receivedQty}, left {remaining})</span>
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-gray-500 text-xs">Need by</div>
                        <div>{formatDate(r.needDate)}</div>
                      </div>
                      <div>
                        <div className="text-gray-500 text-xs">Supplier ETA</div>
                        <div>{formatDate(r.supplierEtaDate)}</div>
                      </div>
                      <div>
                        <div className="text-gray-500 text-xs">Ordered by</div>
                        <div className="truncate">{r.orderedBy?.usermail}</div>
                      </div>
                    </div>

                    <div className="mt-3 flex gap-2">
                      <Link
                        className="rounded-lg px-3 py-1.5 text-sm"
                        style={{ border: `1px solid ${THEME.border}` }}
                        to={`/inventory/supply-orders/${r._id}`}
                      >
                        View
                      </Link>
                      <button
                        className="rounded-lg px-3 py-1.5 text-sm"
                        style={{ background: THEME.navy, color: "#fff", opacity: locked ? 0.5 : 1 }}
                        onClick={() => openEdit(r)}
                        disabled={locked}
                      >
                        Edit
                      </button>
                      <button
                        className="rounded-lg px-3 py-1.5 text-sm"
                        style={{ background: "#ef4444", color: "#fff", opacity: locked ? 0.5 : 1 }}
                        onClick={() => onDelete(r)}
                        disabled={locked}
                      >
                        Delete
                      </button>
                      {canReceive && (
                        <button
                          className="rounded-lg px-3 py-1.5 text-sm"
                          style={{ border: `1px solid ${THEME.border}` }}
                          onClick={() => markReceived(r)}
                        >
                          Mark received
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Edit modal */}
        {editItem && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
            <form className="bg-white rounded-2xl max-w-xl w-full p-5" onSubmit={onSaveEdit}>
              <h3 className="text-lg font-semibold mb-4">Edit Supply Order</h3>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs block mb-1">Quantity</label>
                  <input
                    className="w-full rounded-lg px-3 py-2 border focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                    style={{ borderColor: THEME.border }}
                    name="quantity"
                    type="number"
                    min="1"
                    value={editItem.quantity}
                    onChange={onEditChange}
                    required
                  />
                </div>

                <div>
                  <label className="text-xs block mb-1">Need date</label>
                  <input
                    className="w-full rounded-lg px-3 py-2 border focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                    style={{ borderColor: THEME.border }}
                    name="needDate"
                    type="date"
                    value={editItem.needDate}
                    onChange={onEditChange}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs block mb-1">Note</label>
                  <textarea
                    className="w-full rounded-lg px-3 py-2 border focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                    style={{ borderColor: THEME.border }}
                    name="note"
                    value={editItem.note}
                    onChange={onEditChange}
                    rows={3}
                  />
                </div>

                <div className="md:col-span-2 text-sm text-gray-600">
                  <div>Supplier ETA: <strong>{formatDate(editItem.supplierEtaDate)}</strong></div>
                  <div className="mt-1">
                    Status: <StatusPill status={editItem.status} />
                    {normalizeStatus(editItem.status) === "delivered" && (
                      <button
                        type="button"
                        className="ml-3 rounded-lg px-3 py-1.5 text-xs"
                        style={{ border: `1px solid ${THEME.border}` }}
                        onClick={async () => {
                          const remaining = Math.max(
                            0,
                            (editItem.quantity || 0) - (editItem.receivedQty || 0)
                          );
                          if (remaining <= 0) return alert("Nothing left to receive.");
                          await receiveSupplyOrder(editItem._id, {
                            qty: remaining,
                            note: "Full remaining receipt",
                          });
                          await load();
                          closeEdit();
                        }}
                      >
                        Mark full received
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  className="rounded-lg px-4 py-2 text-sm"
                  style={{ border: `1px solid ${THEME.border}` }}
                  onClick={closeEdit}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  className="rounded-lg px-4 py-2 text-sm font-semibold shadow-sm"
                  style={{ background: THEME.navy, color: "#fff" }}
                  disabled={saving}
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
