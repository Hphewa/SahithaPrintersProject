import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../../services/api";

export default function SuppliersList() {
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
      // if your backend is /api/suppliers, change it here
      const { data } = await api.get("/api/users/suppliers", {
        params: { q, page: 1, limit: 50, sort: "-createdAt" },
      });
      setRows(data.data || []);
      setTotal(data.meta?.total || 0);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  }, [q]);

  useEffect(() => { load(); }, [load]);

  const onDelete = async (id) => {
    if (!window.confirm("Delete this supplier?")) return;
    try {
      await api.delete(`/api/users/suppliers/${id}`);
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };

  const readEmail = (s) =>
    s.email || s.person_id?.useremail || s.person?.useremail || s.person_id?.usermail || "-";

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">Suppliers ({total})</h2>
        <Link className="btn" to="/inventory/suppliers/new">Add Supplier</Link>
      </div>

      <div className="mb-4">
        <input
          className="input input-bordered w-full md:w-80"
          placeholder="Search by name/company/phone"
          defaultValue={q}
          onKeyDown={(e) => {
            if (e.key === "Enter") setParams({ q: e.currentTarget.value });
          }}
        />
      </div>

      {busy && <div>Loading…</div>}
      {err && <div className="text-red-600 mb-3">{err}</div>}

      {!busy && rows.length === 0 && <div>No suppliers found.</div>}

      {!busy && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Company</th>
                <th>Email</th>
                <th>Phone</th>
                <th className="w-56 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s._id}>
                  <td>{s.name}</td>
                  <td>{s.company_name}</td>
                  <td>{readEmail(s)}</td>
                  <td>{s.phone_number || "-"}</td>
                  <td className="flex gap-2 justify-end">
                    <Link className="btn btn-sm btn-outline"
                          to={`/inventory/suppliers/${s._id}/view`}>
                      View
                    </Link>
                    <Link className="btn btn-sm" to={`/inventory/suppliers/${s._id}`}>
                      Edit
                    </Link>
                    <button className="btn btn-sm btn-error" onClick={() => onDelete(s._id)}>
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
