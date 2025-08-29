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
      // API request for workers list
      const { data } = await api.get("/api/users/workers", {
        params: { q, limit: 50, page: 1, sort: "-createdAt" },
      });
      setRows(data.data || []); // ensure the correct response structure
      setTotal(data.meta?.total || 0); // update total count
    } catch (e) {
      setErr(e?.response?.data?.message || e.message); // error handling
    } finally {
      setBusy(false);
    }
  }, [q]);

  useEffect(() => {
    load(); // Call the load function on mount
  }, [load]);

  const onDelete = async (id) => {
    if (!window.confirm("Delete this worker?")) return;
    try {
      await api.delete(`/api/users/workers/${id}`); // Delete worker
      await load(); // Reload the list after deletion
    } catch (e) {
      alert(e?.response?.data?.message || e.message); // error handling
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">Workers ({total})</h2>
        <Link className="btn" to="/owner/workers/new">Add Worker</Link>
      </div>

      <div className="mb-4">
        <input
          className="input input-bordered w-full md:w-80"
          placeholder="Search by name/role/phone"
          defaultValue={q}
          onKeyDown={(e) => {
            if (e.key === "Enter") setParams({ q: e.currentTarget.value });
          }}
        />
      </div>

      {busy && <div>Loading…</div>}
      {err && <div className="text-red-600 mb-3">{err}</div>}
      {!busy && rows.length === 0 && <div>No workers found.</div>}

      {!busy && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Email</th>
                <th>Phone</th>
                <th>NIC</th>        {/* Display NIC */}
                <th>Address</th>    {/* Display Address */}
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => (
                <tr key={w._id}>
                  <td>{w.name}</td>
                  <td>{w.worker_role}</td>
                  <td>{w.person_id?.usermail}</td>
                  <td>{w.phone_number || "-"}</td>
                  <td>{w.nic || "-"}</td>          {/* Display NIC */}
                  <td>{w.address || "-"}</td>      {/* Display Address */}
                  <td className="flex gap-2">
                    <Link className="btn btn-sm" to={`/owner/workers/${w._id}`}>Edit</Link>
                    <button
                      className="btn btn-sm btn-error"
                      onClick={() => onDelete(w._id)}
                    >
                      Delete
                    </button>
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
