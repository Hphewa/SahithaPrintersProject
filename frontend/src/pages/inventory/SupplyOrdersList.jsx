// frontend/src/pages/inventory/SupplyOrdersList.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listSupplyOrders,
  deleteSupplyOrder,
  updateSupplyOrder,
  receiveSupplyOrder,
} from "../../services/api";
import { Link } from "react-router-dom";

// helpers
function formatDate(d) {
  if (!d) return "-";
  try { return new Date(d).toLocaleDateString(); } catch { return "-"; }
}

export default function SupplyOrdersList() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");

  // edit modal
  const [editItem, setEditItem] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setErr("");
    try {
      const data = await listSupplyOrders({ page: 1, limit: 50 });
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
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return rows;
    return rows.filter((r) =>
      [
        r.material?.materialId,
        r.material?.name,
        r.material?.category,
        r.supplier?.name,
        r.supplier?.company_name,
        r.orderedBy?.usermail,
        r.status,
      ]
        .filter(Boolean)
        .some((x) => String(x).toLowerCase().includes(t))
    );
  }, [rows, q]);

  const openEdit = (row) => {
    setEditItem({
      _id: row._id,
      quantity: row.quantity,
      needDate: row.needDate ? String(row.needDate).slice(0, 10) : "",
      note: row.note || "",
      status: row.status,
      material: row.material,
      supplier: row.supplier,
      orderedBy: row.orderedBy,
      createdAt: row.createdAt,
      supplierEtaDate: row.supplierEtaDate || null,
      receivedQty: row.receivedQty || 0,
    });
  };

  const closeEdit = () => { setEditItem(null); setSaving(false); };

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

  const showMarkReceived = (status) => status === "delivered";
  const isLocked = (status) => status === "received" || status === "cancelled";

  return (
    <div className="max-w-6xl mx-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-semibold">Raw Material Orders</h1>
          <p className="text-sm opacity-70">Create, view, update, and manage supply orders</p>
        </div>
        <Link className="btn btn-primary" to="/inventory/supply-orders/new">
          + Place new order
        </Link>
      </div>

      <div className="mb-3 flex items-center gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by material, supplier, email, status…"
          className="w-full border rounded p-2"
        />
      </div>

      {err && <div className="text-red-600 mb-3">{err}</div>}
      {loading ? (
        <div className="p-6">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="p-6 text-sm text-gray-600 bg-gray-50 rounded">No orders found.</div>
      ) : (
        <div className="overflow-auto rounded border">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr className="text-left">
                <th className="px-3 py-2">Material</th>
                <th className="px-3 py-2">Supplier</th>
                <th className="px-3 py-2">Qty</th>
                <th className="px-3 py-2">Need by</th>
                <th className="px-3 py-2">Supplier ETA</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Ordered by</th>
                <th className="px-3 py-2 w-56 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const canReceive = showMarkReceived(r.status);
                const locked = isLocked(r.status);
                const remaining = Math.max(0, (r.quantity || 0) - (r.receivedQty || 0));

                return (
                  <tr key={r._id} className="border-t">
                    <td className="px-3 py-2">
                      <div className="font-medium">{r.material?.name}</div>
                      <div className="text-xs text-gray-500">
                        {r.material?.materialId} • {r.material?.category}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div>{r.supplier?.name}</div>
                      <div className="text-xs text-gray-500">{r.supplier?.company_name}</div>
                    </td>
                    <td className="px-3 py-2">
                      {r.quantity}
                      {r.receivedQty > 0 && (
                        <span className="ml-2 text-xs text-gray-500">
                          (received {r.receivedQty}, left {remaining})
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">{formatDate(r.needDate)}</td>
                    <td className="px-3 py-2">{formatDate(r.supplierEtaDate)}</td>

                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                          {r.status}
                        </span>
                        {canReceive && (
                          <button
                            className="btn btn-xs"
                            onClick={() => markReceived(r)}
                            title="Mark this order as received (partial or full)"
                          >
                            Mark received
                          </button>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-2">{r.orderedBy?.usermail}</td>
                    <td className="px-3 py-2">
                      <div className="flex gap-2 justify-end">
                        <Link className="btn btn-sm btn-outline" to={`/inventory/supply-orders/${r._id}`}>
                          View
                        </Link>
                        <button className="btn btn-sm" onClick={() => openEdit(r)} disabled={locked}>
                          Edit
                        </button>
                        <button className="btn btn-sm btn-error" onClick={() => onDelete(r)} disabled={locked}>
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
      )}

      {/* Edit modal */}
      {editItem && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <form className="bg-white rounded-lg max-w-xl w-full p-4" onSubmit={onSaveEdit}>
            <h3 className="text-lg font-semibold mb-3">Edit Supply Order</h3>

            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs block mb-1">Quantity</label>
                <input
                  className="input input-bordered w-full"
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
                  className="input input-bordered w-full"
                  name="needDate"
                  type="date"
                  value={editItem.needDate}
                  onChange={onEditChange}
                />
              </div>

              <div className="md:col-span-2">
                <label className="text-xs block mb-1">Note</label>
                <textarea
                  className="textarea textarea-bordered w-full"
                  name="note"
                  value={editItem.note}
                  onChange={onEditChange}
                  rows={3}
                />
              </div>

              <div className="md:col-span-2">
                <div className="text-xs text-gray-600">
                  Supplier ETA: <strong>{formatDate(editItem.supplierEtaDate)}</strong>
                </div>
                <div className="text-xs text-gray-600">
                  Status: <strong>{editItem.status}</strong>
                  {editItem.status === "delivered" && (
                    <button
                      type="button"
                      className="btn btn-xs ml-2"
                      onClick={async () => {
                        const remaining = Math.max(0, (editItem.quantity || 0) - (editItem.receivedQty || 0));
                        if (remaining <= 0) return alert("Nothing left to receive.");
                        await receiveSupplyOrder(editItem._id, { qty: remaining, note: "Full remaining receipt" });
                        await load();
                        closeEdit();
                      }}
                    >
                      Mark received
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={closeEdit} disabled={saving}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
