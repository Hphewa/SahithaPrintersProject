// frontend/src/pages/inventory/SuppliersList.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../../services/api";

/** Tiny helpers */
const getInitials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || "")
    .join("") || "SP";

const Email = ({ value }) =>
  value ? (
    <a href={`mailto:${value}`} className="hover:underline">{value}</a>
  ) : (
    <span className="text-gray-400">—</span>
  );

const Phone = ({ value }) =>
  value ? (
    <a href={`tel:${value}`} className="hover:underline">{value}</a>
  ) : (
    <span className="text-gray-400">—</span>
  );

export default function SuppliersList() {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [params, setParams] = useSearchParams();

  // URL-driven query + local draft for debounce typing
  const qURL = params.get("q") || "";
  const [qDraft, setQDraft] = useState(qURL);
  const debounceRef = useRef(null);

  const load = useCallback(
    async (query) => {
      setBusy(true);
      setErr("");
      try {
        const { data } = await api.get("/api/users/suppliers", {
          params: { q: query ?? qURL, page: 1, limit: 50, sort: "-createdAt" },
        });
        setRows(data.data || []);
        setTotal(data.meta?.total || 0);
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        setBusy(false);
      }
    },
    [qURL]
  );

  useEffect(() => {
    load();
  }, [load]);

  // Debounce typing -> URL -> fetch
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const next = qDraft.trim();
      if (next === qURL) return;
      setParams(next ? { q: next } : {});
      load(next);
    }, 350);
    return () => clearTimeout(debounceRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qDraft]);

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
    s.email || s.person_id?.useremail || s.person?.useremail || s.person_id?.usermail || "";

  const hasSearch = useMemo(() => qURL.trim().length > 0, [qURL]);

  return (
    <div className="mx-auto w-[98vw] max-w-6xl px-4 py-8">
      {/* Header */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Suppliers</h1>
          <p className="text-sm text-gray-500">
            Manage all supplier contacts • <span className="font-medium text-gray-700">{total}</span> total
          </p>
        </div>
        <Link
          to="/inventory/suppliers/new"
          className="inline-flex items-center justify-center rounded-lg bg-[#0B1F44] px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
        >
          + Add Supplier
        </Link>
      </div>

      {/* Search */}
      <div className="mb-4 flex items-center gap-2">
        <div className="relative w-full sm:max-w-md">
          <span className="pointer-events-none absolute left-3 top-2.5 text-gray-400">
            {/* search icon */}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M15.5 15.5L20 20"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </span>
          <input
            className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-10 text-sm outline-none ring-0 placeholder:text-gray-400 focus:border-gray-300 focus:ring-2 focus:ring-[rgba(11,31,68,0.12)]"
            placeholder="Search by name, company, email or phone"
            value={qDraft}
            onChange={(e) => setQDraft(e.target.value)}
          />
          {qDraft ? (
            <button
              className="absolute right-2 top-2.5 rounded-full p-1 text-gray-400 hover:text-gray-600"
              onClick={() => setQDraft("")}
              title="Clear"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M6 6L18 18M6 18L18 6" stroke="currentColor" strokeWidth="1.8" />
              </svg>
            </button>
          ) : null}
        </div>
        {hasSearch && (
          <span className="hidden rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600 sm:inline">
            filtered
          </span>
        )}
      </div>

      {/* States */}
      {err && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">
          {err}
        </div>
      )}

      {busy && (
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          {/* skeleton rows */}
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center justify-between border-b last:border-0 py-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-gray-200 animate-pulse" />
                <div className="h-4 w-40 rounded bg-gray-200 animate-pulse" />
              </div>
              <div className="hidden h-4 w-52 rounded bg-gray-200 animate-pulse sm:block" />
              <div className="hidden h-4 w-52 rounded bg-gray-200 animate-pulse md:block" />
              <div className="h-8 w-40 rounded bg-gray-200 animate-pulse" />
            </div>
          ))}
        </div>
      )}

      {!busy && rows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-8 text-center">
          <div className="mx-auto mb-2 h-10 w-10 rounded-full bg-gray-200" />
          <p className="text-sm text-gray-600">
            {hasSearch ? "No suppliers match your search." : "You don’t have any suppliers yet."}
          </p>
          <div className="mt-3">
            <Link
              to="/inventory/suppliers/new"
              className="inline-flex items-center justify-center rounded-lg bg-[#0B1F44] px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
            >
              Add your first supplier
            </Link>
          </div>
        </div>
      )}

      {/* Table */}
      {!busy && rows.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="sticky top-0 z-10 bg-gray-50 text-left text-gray-600">
              <tr>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s, idx) => {
                const email = readEmail(s);
                const zebra = idx % 2 === 1 ? "bg-gray-50/40" : "bg-white";
                return (
                  <tr key={s._id} className={`${zebra} border-t border-gray-100 hover:bg-gray-50`}>
                    {/* Supplier */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="grid h-9 w-9 place-items-center rounded-full bg-indigo-100 text-indigo-700 text-xs font-semibold">
                          {getInitials(s.name)}
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">{s.name || "—"}</div>
                          {s.address ? (
                            <div className="text-xs text-gray-500 line-clamp-1">{s.address}</div>
                          ) : null}
                        </div>
                      </div>
                    </td>

                    {/* Company */}
                    <td className="px-4 py-3">
                      {s.company_name ? (
                        <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700">
                          {s.company_name}
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>

                    {/* Email */}
                    <td className="px-4 py-3">
                      <Email value={email} />
                    </td>

                    {/* Phone */}
                    <td className="px-4 py-3">
                      <Phone value={s.phone_number} />
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/inventory/suppliers/${s._id}/view`}
                          className="inline-flex items-center rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                        >
                          View
                        </Link>
                        <Link
                          to={`/inventory/suppliers/${s._id}`}
                          className="inline-flex items-center rounded-lg bg-[#0B1F44] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                        >
                          Edit
                        </Link>
                        <button
                          onClick={() => onDelete(s._id)}
                          className="inline-flex items-center rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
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
      )}

      {/* Footer hint */}
      {rows.length > 0 && (
        <div className="mt-3 text-xs text-gray-500">
          Showing up to 50 suppliers. Use search to narrow the list.
        </div>
      )}
    </div>
  );
}
