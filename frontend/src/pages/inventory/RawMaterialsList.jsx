import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listRawMaterials, deleteRawMaterial } from "../../services/api";

/* ---- brand colors ---- */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";

export default function RawMaterialsList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [cat, setCat] = useState("All");
  const [uom, setUom] = useState("All");

  useEffect(() => {
    (async () => {
      try {
        const res = await listRawMaterials();
        setRows(Array.isArray(res) ? res : (res?.data || []));
      } catch (e) {
        alert(e?.response?.data?.message || e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  /* ---- derived sets ---- */
  const categories = useMemo(() => {
    const s = new Set(rows.map((r) => r.category).filter(Boolean));
    return ["All", ...Array.from(s).sort()];
  }, [rows]);

  const uoms = useMemo(() => {
    const s = new Set(rows.map((r) => r.uom).filter(Boolean));
    return ["All", ...Array.from(s).sort()];
  }, [rows]);

  const stats = useMemo(() => {
    const total = rows.length;
    const low = rows.filter((r) => Number(r.quantity) <= Number(r.reorderLevel)).length;
    const zero = rows.filter((r) => Number(r.quantity) <= 0).length;
    return { total, low, zero };
  }, [rows]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      const inCat = cat === "All" || r.category === cat;
      const inUom = uom === "All" || r.uom === uom;
      const inQuery =
        !term ||
        [r.materialId, r.name, r.category, r.uom, r.brand]
          .filter(Boolean)
          .some((f) => String(f).toLowerCase().includes(term));
      return inCat && inUom && inQuery;
    });
  }, [rows, q, cat, uom]);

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
    <div className="max-w-7xl mx-auto px-4 py-6" style={{ background: CLOUD }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>
            Raw Materials
          </h1>
          <p className="text-sm opacity-70">
            Track papers, boards, inks &amp; finishing materials
          </p>
        </div>
        <Link
          to="/inventory/raw-materials/new"
          className="px-4 py-2 rounded-xl text-white shadow hover:shadow-md transition"
          style={{ background: NAVY }}
        >
          + Add Raw Material
        </Link>
      </div>

      {/* Stats strip */}
      <div className="grid sm:grid-cols-3 gap-3 mb-6">
        <StatCard label="Total Items" value={stats.total} />
        <StatCard label="Low Stock" value={stats.low} badgeClass="bg-amber-100 text-amber-700" />
        <StatCard label="Out of Stock" value={stats.zero} badgeClass="bg-red-100 text-red-700" />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl shadow p-4 mb-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center">
          <div className="flex-1">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by ID, name, category, UOM, brand…"
              className="w-full px-4 py-2 rounded-xl border focus:outline-none focus:ring"
              style={{ borderColor: "#e5e7eb" }}
            />
          </div>

          <div className="flex items-center gap-2">
            <label className="text-sm opacity-70">UOM</label>
            <select
              value={uom}
              onChange={(e) => setUom(e.target.value)}
              className="px-3 py-2 rounded-xl border bg-white"
            >
              {uoms.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Category tabs */}
        <div className="mt-3 overflow-x-auto">
          <div className="flex gap-2 min-w-max">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`px-3 py-1.5 rounded-full whitespace-nowrap border transition ${
                  cat === c
                    ? "text-white"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
                style={{
                  background: cat === c ? NAVY : "white",
                  borderColor: cat === c ? NAVY : "#e5e7eb",
                }}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="p-6">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="p-6 text-sm text-gray-600 bg-white rounded-2xl shadow">
          No raw materials found.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((r) => {
            const low = Number(r.quantity) <= Number(r.reorderLevel);
            const out = Number(r.quantity) <= 0;
            return (
              <div
                key={r._id}
                className="rounded-2xl bg-white shadow hover:shadow-md transition p-4 border"
                style={{ borderColor: "#eef1f5" }}
              >
                {/* Top line */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono opacity-70">{r.materialId}</div>
                    <h3 className="text-lg font-semibold mt-0.5" style={{ color: NAVY }}>
                      {r.name}
                    </h3>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                      <Chip label={r.category} />
                      {r.brand && <Chip label={r.brand} />}
                      {r.uom && <Chip label={r.uom} />}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-2xl font-bold">{r.quantity}</div>
                    <div className="text-xs opacity-60">Qty</div>
                  </div>
                </div>

                {/* Status */}
                <div className="mt-3">
                  {out ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
                      Out of stock
                    </span>
                  ) : low ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                      Low stock (≤ {r.reorderLevel})
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                      OK
                    </span>
                  )}
                </div>

                {/* Reorder line */}
                <div className="mt-2 text-xs opacity-70">
                  Reorder level: <span className="font-medium">{r.reorderLevel}</span>
                </div>

                {/* Actions */}
                <div className="mt-4 flex items-center gap-2">
                  <Link
                    to={`/inventory/raw-materials/${r._id}`}
                    className="px-3 py-1.5 rounded-xl border"
                    style={{ borderColor: NAVY, color: NAVY }}
                  >
                    Edit
                  </Link>

                  {low ? (
                    <Link
                      to={`/inventory/supply-orders/new?material=${r._id}`}
                      className="px-3 py-1.5 rounded-xl text-white"
                      style={{ background: NAVY }}
                    >
                      Place order
                    </Link>
                  ) : (
                    <button
                      disabled
                      className="px-3 py-1.5 rounded-xl border text-gray-400"
                    >
                      Place order
                    </button>
                  )}

                  <button
                    className="px-3 py-1.5 rounded-xl text-red-600 border border-red-200 hover:bg-red-50 disabled:opacity-50"
                    disabled={deletingId === r._id}
                    onClick={() => onDelete(r._id, r.name)}
                  >
                    {deletingId === r._id ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </div>
            );
          })}

          
          <div
            className="rounded-2xl shadow p-4 border"
            style={{ background: "#FEF08A", borderColor: "#fde68a" }} 
          >
          
          </div>
        </div>
      )}
    </div>
  );
}

/* ---- tiny UI bits ---- */
function StatCard({ label, value, badgeClass = "" }) {
  return (
    <div className="rounded-2xl bg-white shadow p-4 border" style={{ borderColor: "#eef1f5" }}>
      <div className="text-sm opacity-70">{label}</div>
      <div className={`mt-1 inline-flex items-center px-3 py-1 rounded-xl text-lg font-semibold ${badgeClass || "bg-slate-100 text-slate-800"}`}>
        {value}
      </div>
    </div>
  );
}

function Chip({ label }) {
  return (
    <span
      className="px-2 py-0.5 rounded-full border text-xs"
      style={{ borderColor: "#e5e7eb", background: "#fafbfd" }}
    >
      {label}
    </span>
  );
}
