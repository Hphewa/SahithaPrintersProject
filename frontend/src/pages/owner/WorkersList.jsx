// frontend/src/pages/owner/WorkersList.jsx
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../../services/api";

export default function WorkersList() {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [params, setParams] = useSearchParams();

  const q = params.get("q") || "";

  const load = useCallback(async () => {
    setBusy(true);
    setErr("");
    try {
      const { data } = await api.get("/api/users/workers", {
        params: { q, limit: 50, page: 1, sort: "-createdAt" },
      });
      setRows(data.data || []);
      setTotal(data.meta?.total || 0);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  }, [q]);

  useEffect(() => {
    load();
  }, [load]);

  const onDelete = async (id) => {
    if (!window.confirm("Delete this worker?")) return;
    try {
      await api.delete(`/api/users/workers/${id}`);
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };

  /* --- ui atoms (match the new look) --- */
  const btnPrimary =
    "inline-flex items-center justify-center rounded-full bg-[#0B2A6B] px-4 py-2 text-white font-semibold shadow-sm hover:opacity-95";
  const btnOutline =
    "inline-flex items-center justify-center rounded-full px-4 py-2 font-semibold text-[#0B2A6B] ring-1 ring-inset ring-[#0B2A6B] bg-white hover:bg-slate-50";
  const btnDanger =
    "inline-flex items-center justify-center rounded-full px-4 py-2 font-semibold text-white bg-red-500 hover:bg-red-600";

  const thClass =
    "text-left py-3 px-3 text-slate-600 text-sm font-medium border-b border-slate-200 whitespace-nowrap";
  const tdClass = "py-3 px-3 align-middle border-b border-slate-100";

  return (
    <div className="max-w-6xl mx-auto px-4 pt-6 pb-10">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-semibold text-[#0B2A6B]">Workers</h2>
          <p className="mt-1 text-sm text-slate-500">
            {total} total • search, view, edit, or remove team members
          </p>
        </div>
        <Link to="/owner/workers/new" className={btnPrimary}>
          + Add Worker
        </Link>
      </div>

      {/* Search */}
      <div className="mb-5 flex items-center gap-2">
        <input
          className="w-full max-w-md rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-800 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-[#0B2A6B]/30 focus:border-[#0B2A6B]"
          placeholder="Search by name, role, phone…"
          defaultValue={q}
          onKeyDown={(e) => {
            if (e.key === "Enter") setParams({ q: e.currentTarget.value });
          }}
        />
        <button
          onClick={() => setParams({ q })}
          className={btnOutline}
          type="button"
        >
          Search
        </button>
      </div>

      {/* Messages */}
      {busy && (
        <div className="rounded-xl bg-slate-50 ring-1 ring-slate-200 px-3 py-2 text-slate-600">
          Loading…
        </div>
      )}
      {err && (
        <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900">
          {err}
        </div>
      )}
      {!busy && rows.length === 0 && (
        <div className="rounded-xl bg-slate-50 ring-1 ring-slate-200 px-3 py-2 text-slate-600">
          No workers found.
        </div>
      )}

      {/* Table */}
      {!busy && rows.length > 0 && (
        <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200 shadow-md">
          <table className="w-full border-collapse">
            <thead className="bg-slate-50">
              <tr>
                {[
                  "Photo",
                  "Name",
                  "Role",
                  "Email",
                  "Phone",
                  "NIC",
                  "Address",
                  "Tasks",
                  "Actions",
                ].map((h) => (
                  <th key={h} className={thClass}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => (
                <tr key={w._id} className="hover:bg-slate-50/50">
                  {/* Photo */}
                  <td className={tdClass}>
                    {w.profile_image_path ? (
                      <img
                        src={`http://localhost:5000${w.profile_image_path}`}
                        alt=""
                        className="h-10 w-10 rounded-full object-cover ring-2 ring-white shadow-[0_0_0_2px_rgba(11,42,107,0.6)]"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-slate-100 ring-2 ring-white shadow-[0_0_0_2px_rgba(11,42,107,0.4)]" />
                    )}
                  </td>

                  {/* Name */}
                  <td className={`${tdClass} font-medium text-slate-800`}>
                    {w.name}
                  </td>

                  <td className={tdClass}>{w.worker_role}</td>
                  <td className={tdClass}>{w.person_id?.usermail}</td>
                  <td className={tdClass}>{w.phone_number || "-"}</td>
                  <td className={tdClass}>{w.nic || "-"}</td>
                  <td className={tdClass}>{w.address || "-"}</td>
                  <td className={tdClass}>{w.task_count ?? 0}</td>

                  {/* Actions */}
                  <td className={`${tdClass} whitespace-nowrap`}>
                    <div className="flex items-center gap-2">
                      <Link to={`/owner/workers/view/${w._id}`} className={btnOutline}>
                        View
                      </Link>
                      <Link to={`/owner/workers/${w._id}`} className={btnPrimary}>
                        Edit
                      </Link>
                      <button onClick={() => onDelete(w._id)} className={btnDanger}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
