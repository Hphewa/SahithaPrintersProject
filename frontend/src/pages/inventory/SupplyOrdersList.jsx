// frontend/src/pages/inventory/SupplyOrdersList.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listSupplyOrders,
  deleteSupplyOrder,
  updateSupplyOrder,
  updateSupplyOrderStatus,
  suppliersForMaterial,
} from "../../services/api";
import { Link } from "react-router-dom";

function formatDate(d) {
  if (!d) return "-";
  try {
    return new Date(d).toLocaleDateString();
  } catch {
    return "-";
  }
}

export default function SupplyOrdersList() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");

  // view modal
  const [viewItem, setViewItem] = useState(null);
  // edit modal
  const [editItem, setEditItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [supplierOptions, setSupplierOptions] = useState([]);

  const load = useCallback(async () => {
    setLoading(true); setErr("");
    try {
      const data = await listSupplyOrders({ page: 1, limit: 50 });
      // service returns data.data or []; but we want meta too
      // if your service only returned array, leave meta default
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
    return rows.filter(r =>
      [
        r.material?.materialId, r.material?.name, r.material?.category,
        r.supplier?.name, r.supplier?.company_name,
        r.orderedBy?.usermail, r.status
      ]
      .filter(Boolean)
      .some(x => String(x).toLowerCase().includes(t))
    );
  }, [rows, q]);

  const openView = (row) => setViewItem(row);
  const closeView = () => setViewItem(null);

  const openEdit = async (row) => {
    setEditItem({
      _id: row._id,
      quantity: row.quantity,
      needDate: row.needDate ? row.needDate.slice(0, 10) : "",
      note: row.note || "",
      status: row.status,
      supplierId: row.supplier?._id || "",
      materialId: row.material?._id || row.material, // for supplier list
      material: row.material,
      supplier: row.supplier,
      orderedBy: row.orderedBy,
      createdAt: row.createdAt,
    });
    // load suppliers for the same material (to allow supplier switch)
    try {
      const opts = await suppliersForMaterial(row.material?._id || row.material);
      setSupplierOptions(opts);
    } catch {
      setSupplierOptions([]);
    }
  };
  const closeEdit = () => {
    setEditItem(null);
    setSupplierOptions([]);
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
        status: editItem.status,
        supplierId: editItem.supplierId || undefined,
      };
      await updateSupplyOrder(editItem._id, payload);
      await load();
      closeEdit();
    } catch (e2) {
      alert(e2?.response?.data?.message || e2.message);
      setSaving(false);
    }
  };

  const onQuickStatus = async (row, status) => {
    try {
      await updateSupplyOrderStatus(row._id, status);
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

  return (
    <div className="max-w-6xl mx-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-semibold">Raw Material Orders</h1>
          <p className="text-sm opacity-70">Create, view, update, and manage supply orders</p>
        </div>
        <Link className="btn btn-primary" to="/inventory/supply-orders/new">+ Place new order</Link>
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
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Ordered by</th>
                <th className="px-3 py-2 w-56 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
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
                  <td className="px-3 py-2">{r.quantity}</td>
                  <td className="px-3 py-2">{formatDate(r.needDate)}</td>
                  <td className="px-3 py-2">
                    <select
                      className="select select-bordered select-xs"
                      value={r.status}
                      onChange={(e) => onQuickStatus(r, e.target.value)}
                    >
                      <option value="pending">pending</option>
                      <option value="ordered">ordered</option>
                      <option value="received">received</option>
                      <option value="cancelled">cancelled</option>
                    </select>
                  </td>
                  <td className="px-3 py-2">{r.orderedBy?.usermail}</td>
                  <td className="px-3 py-2">
                    <div className="flex gap-2 justify-end">
                      <button className="btn btn-sm btn-outline" onClick={() => openView(r)}>View</button>
                      <button className="btn btn-sm" onClick={() => openEdit(r)}>Edit</button>
                      <button className="btn btn-sm btn-error" onClick={() => onDelete(r)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* View modal */}
      {viewItem && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-lg w-full p-4">
            <h3 className="text-lg font-semibold mb-3">Supply Order</h3>
            <div className="grid gap-2 text-sm">
              <div><b>Material:</b> {viewItem.material?.name} ({viewItem.material?.materialId})</div>
              <div><b>Category:</b> {viewItem.material?.category}</div>
              <div><b>Supplier:</b> {viewItem.supplier?.name} ({viewItem.supplier?.company_name})</div>
              <div><b>Quantity:</b> {viewItem.quantity}</div>
              <div><b>Need by:</b> {formatDate(viewItem.needDate)}</div>
              <div><b>Status:</b> {viewItem.status}</div>
              <div><b>Ordered by:</b> {viewItem.orderedBy?.usermail}</div>
              <div><b>Note:</b> {viewItem.note || "-"}</div>
              <div className="text-xs text-gray-500">
                Created: {new Date(viewItem.createdAt).toLocaleString()}
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn" onClick={closeView}>Close</button>
            </div>
          </div>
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
              <div>
                <label className="text-xs block mb-1">Status</label>
                <select
                  className="select select-bordered w-full"
                  name="status"
                  value={editItem.status}
                  onChange={onEditChange}
                >
                  <option value="pending">pending</option>
                  <option value="ordered">ordered</option>
                  <option value="received">received</option>
                  <option value="cancelled">cancelled</option>
                </select>
              </div>
              <div>
                <label className="text-xs block mb-1">Supplier</label>
                <select
                  className="select select-bordered w-full"
                  name="supplierId"
                  value={editItem.supplierId}
                  onChange={onEditChange}
                >
                  <option value="">(keep current)</option>
                  {supplierOptions.map(s => (
                    <option key={s.supplierId} value={s.supplierId}>
                      {s.supplierName} — {s.company_name}
                    </option>
                  ))}
                </select>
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
