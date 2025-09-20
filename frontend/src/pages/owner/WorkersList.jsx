// frontend/src/pages/owner/WorkersList.jsx
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../../services/api";

/* -------- palette -------- */
const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";
const WHITE = "#FFFFFF";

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

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 16px" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <h2 style={{ fontSize: 22, fontWeight: 700, color: NAVY }}>
          Workers ({total})
        </h2>
        <Link
          to="/owner/workers/new"
          style={{
            background: NAVY,
            color: WHITE,
            padding: "10px 18px",
            borderRadius: 10,
            fontWeight: 700,
            boxShadow: "0 4px 10px rgba(11,42,107,0.15)",
            textDecoration: "none",
          }}
        >
          + Add Worker
        </Link>
      </div>

      {/* Search */}
      <div
        style={{
          marginBottom: 20,
          display: "flex",
          gap: 8,
          alignItems: "center",
        }}
      >
        <input
          style={{
            flex: 1,
            maxWidth: 400,
            padding: "10px 12px",
            border: `1px solid ${NAVY}`,
            borderRadius: 8,
            outline: "none",
          }}
          placeholder="Search by name, role, phone..."
          defaultValue={q}
          onKeyDown={(e) => {
            if (e.key === "Enter") setParams({ q: e.currentTarget.value });
          }}
        />
        <button
          onClick={() => setParams({ q })}
          style={{
            background: NAVY,
            color: WHITE,
            padding: "10px 16px",
            borderRadius: 8,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Search
        </button>
      </div>

      {/* Messages */}
      {busy && <div>Loading…</div>}
      {err && <div style={{ color: "red", marginBottom: 12 }}>{err}</div>}
      {!busy && rows.length === 0 && <div>No workers found.</div>}

      {/* Table */}
      {!busy && rows.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: SOFT }}>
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
                  <th
                    key={h}
                    style={{
                      textAlign: "left",
                      padding: "12px 8px",
                      color: NAVY,
                      fontSize: 13,
                      fontWeight: 700,
                      borderBottom: `2px solid ${SOFT}`,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => (
                <tr
                  key={w._id}
                  style={{
                    borderBottom: `1px solid ${SOFT}`,
                  }}
                >
                  {/* Photo */}
                  <td style={{ padding: "10px 8px" }}>
                    {w.profile_image_path ? (
                      <img
                        src={`http://localhost:5000${w.profile_image_path}`}
                        alt=""
                        style={{
                          height: 40,
                          width: 40,
                          borderRadius: "50%",
                          objectFit: "cover",
                          border: `2px solid ${NAVY}`,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          height: 40,
                          width: 40,
                          borderRadius: "50%",
                          background: SOFT,
                          border: `2px solid ${NAVY}`,
                        }}
                      />
                    )}
                  </td>

                  {/* Name */}
                  <td style={{ padding: "10px 8px", fontWeight: 600, color: NAVY }}>
                    {w.name}
                  </td>

                  <td style={{ padding: "10px 8px" }}>{w.worker_role}</td>
                  <td style={{ padding: "10px 8px" }}>{w.person_id?.usermail}</td>
                  <td style={{ padding: "10px 8px" }}>{w.phone_number || "-"}</td>
                  <td style={{ padding: "10px 8px" }}>{w.nic || "-"}</td>
                  <td style={{ padding: "10px 8px" }}>{w.address || "-"}</td>
                  <td style={{ padding: "10px 8px" }}>{w.task_count ?? 0}</td>

                  {/* Actions */}
                  <td
                    style={{
                      padding: "10px 8px",
                      whiteSpace: "nowrap",
                      verticalAlign: "middle",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        flexWrap: "nowrap",
                      }}
                    >
                      <Link
                        to={`/owner/workers/view/${w._id}`}
                        style={btnSecondary}
                      >
                        View
                      </Link>
                      <Link to={`/owner/workers/${w._id}`} style={btnPrimary}>
                        Edit
                      </Link>
                      <button
                        onClick={() => onDelete(w._id)}
                        style={btnDanger}
                      >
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

/* -------- button styles -------- */
const btnBase = {
  padding: "6px 12px",
  borderRadius: 8,
  fontWeight: 600,
  fontSize: 13,
  cursor: "pointer",
  border: "none",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  textDecoration: "none",
};

const btnPrimary = {
  ...btnBase,
  background: NAVY,
  color: WHITE,
};

const btnSecondary = {
  ...btnBase,
  background: SOFT,
  color: NAVY,
  border: `1px solid ${NAVY}`,
};

const btnDanger = {
  ...btnBase,
  background: "red",
  color: WHITE,
};
