// frontend/src/pages/inventory/RawMaterialsList.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listRawMaterials, deleteRawMaterial } from "../../services/api";

export default function RawMaterialsList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [deletingId, setDeletingId] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await listRawMaterials();
        // FIX: listRawMaterials already returns an array
        setRows(Array.isArray(res) ? res : (res?.data || []));
      } catch (e) {
        alert(e?.response?.data?.message || e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((r) =>
      [r.materialId, r.name, r.category, r.uom, r.brand]
        .filter(Boolean)
        .some((f) => String(f).toLowerCase().includes(term))
    );
  }, [rows, q]);

  const onDelete = async (id, label) => {
    if (!window.confirm(`Delete "${label}"? This cannot be undone.`)) return;
    try {
      setDeletingId(id);
      const res = await deleteRawMaterial(id);
      if (res?.ok || res?.deleted === 1) {
        setRows((prev) => prev.filter((x) => x._id !== id));
      } else {
        alert(res?.message || "Delete failed");
      }
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    } finally {
      setDeletingId("");
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-semibold">Raw Materials</h1>
          <p className="text-sm opacity-70">
            Track papers, boards, inks &amp; finishing materials
          </p>
        </div>
        <Link
          to="/inventory/raw-materials/new"
          className="btn btn-primary px-4 py-2 rounded"
        >
          + Add Raw Material
        </Link>
      </div>

      <div className="mb-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by ID, name, category, UOM, brand…"
          className="w-full border rounded p-2"
        />
      </div>

      {loading ? (
        <div className="p-6">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="p-6 text-sm text-gray-600 bg-gray-50 rounded">
          No raw materials found.
        </div>
      ) : (
        <div className="overflow-auto rounded border">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr className="text-left">
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">UOM</th>
                <th className="px-3 py-2">Qty</th>
                <th className="px-3 py-2">Reorder</th>
                <th className="px-3 py-2">Brand</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 w-48">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const low = Number(r.quantity) <= Number(r.reorderLevel);
                return (
                  <tr key={r._id} className="border-t">
                    <td className="px-3 py-2 font-mono">{r.materialId}</td>
                    <td className="px-3 py-2">{r.name}</td>
                    <td className="px-3 py-2">{r.category}</td>
                    <td className="px-3 py-2">{r.uom}</td>
                    <td className="px-3 py-2">{r.quantity}</td>
                    <td className="px-3 py-2">{r.reorderLevel}</td>
                    <td className="px-3 py-2">{r.brand || "-"}</td>
                    <td className="px-3 py-2">
                      {low ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
                          Low stock
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
                          OK
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 flex gap-3 items-center">
                      <Link
                        to={`/inventory/raw-materials/${r._id}`}
                        className="text-blue-600 hover:underline"
                      >
                        Edit
                      </Link>

                      {low ? (
                        <Link
                          to={`/inventory/supply-orders/new?material=${r._id}`}
                          className="text-emerald-700 hover:underline"
                        >
                          Place order
                        </Link>
                      ) : (
                        <span className="text-gray-400 select-none">
                          Place order
                        </span>
                      )}

                      <button
                        className="text-red-600 hover:underline disabled:opacity-50"
                        disabled={deletingId === r._id}
                        onClick={() => onDelete(r._id, r.name)}
                      >
                        {deletingId === r._id ? "Deleting…" : "Delete"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
