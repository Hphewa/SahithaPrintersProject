// frontend/src/pages/owner/TaskReportPage.jsx
import { useEffect, useMemo, useState } from "react";

/* ------------------ helpers: auth + base url ------------------ */
const API_BASE = process.env.REACT_APP_API_BASE_URL || "http://localhost:5000";

function getAuthToken() {
  return (
    localStorage.getItem("sp_token") ||
    localStorage.getItem("token") ||
    ""
  );
}
function authHeaders() {
  const t = getAuthToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}
function nowString() {
  const d = new Date();
  return d.toLocaleDateString() + " – " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/* ---------------------------- page ---------------------------- */
export default function TaskReportPage() {
  const [data, setData] = useState(null);
  const [dateBy, setDateBy] = useState("created"); // "created" | "due"
  const [from, setFrom] = useState(() =>
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      .toISOString()
      .slice(0, 10)
  );
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);

  const qs = useMemo(
    () => new URLSearchParams({ dateBy, from, to }).toString(),
    [dateBy, from, to]
  );

  async function fetchReport() {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/task-report?${qs}`, {
        headers: { ...authHeaders(), "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error(await res.text());
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error("Report load failed:", err?.message || err);
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // load once; use Refresh after changing filters

  // Download directly (no new tab)
  async function downloadPDF() {
    try {
      const res = await fetch(`${API_BASE}/api/task-report/pdf?${qs}`, {
        headers: { ...authHeaders() },
      });
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `task-report_${new Date().toISOString().slice(0,10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("PDF download failed:", err?.message || err);
    }
  }

  /* --------- derived: role distribution (UI only) --------- */
  const roleDistribution = useMemo(() => {
    if (!data?.byEmployee?.length) return [];
    const map = new Map();
    data.byEmployee.forEach((r) => {
      const key = (r.role || "unknown").toLowerCase();
      map.set(key, (map.get(key) || 0) + (r.total || 0));
    });
    const label = (k) =>
      k === "designer" ? "Designer"
      : k === "worker" ? "Worker"
      : k === "delivery" ? "Delivery"
      : k.charAt(0).toUpperCase() + k.slice(1);
    return Array.from(map.entries()).map(([k, v]) => ({ role: label(k), total: v }));
  }, [data]);

  return (
    <div className="container" style={{ padding: "16px 20px" }}>
      {/* ======================= Header ======================= */}
      <header style={{
        display: "flex", alignItems: "center",
        justifyContent: "space-between", marginBottom: 12
      }}>
        <div>
          <h2 style={{ margin: 0 }}>Task Management Report</h2>
          <div style={{ color: "#666", fontSize: 12 }}>
            Sahitha Printers – Owner View
          </div>
          <div style={{ color: "#888", fontSize: 12, marginTop: 2 }}>
            {nowString()}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <select value={dateBy} onChange={(e) => setDateBy(e.target.value)}>
            <option value="created">Created date</option>
            <option value="due">Due date</option>
          </select>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <button onClick={fetchReport} disabled={loading}>
            {loading ? "Loading..." : "Refresh"}
          </button>
          <button onClick={downloadPDF} disabled={!data}>
            Download PDF
          </button>
        </div>
      </header>

      {/* =================== Content Sections =================== */}
      {!data && <div>{loading ? "Loading..." : "No data"}</div>}

      {data && (
        <>
          {/* 2) Employee-wise Task Summary (core table) */}
          <section style={{ marginTop: 10 }}>
            <h3 style={{ marginTop: 0 }}>Employee-wise Task Summary</h3>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {["Employee Name", "Role", "Total Tasks", "Completed", "In Progress", "Pending", "Late Tasks"].map((h) => (
                      <th key={h} style={th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.byEmployee.map((r) => (
                    <tr key={r.employeeId}>
                      <td style={td}>{r.employeeName}</td>
                      <td style={td}>{r.role}</td>
                      <td style={td}>{r.total}</td>
                      <td style={td}>{r.completed}</td>
                      <td style={td}>{r.in_progress}</td>
                      <td style={td}>{r.pending}</td>
                      <td style={td}>{r.late}</td>
                    </tr>
                  ))}
                  {!data.byEmployee.length && (
                    <tr><td style={td} colSpan={7}>No tasks in this period.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 3) Summary Dashboard */}
          <section style={{ marginTop: 16 }}>
            <h3 style={{ marginTop: 0 }}>Summary Dashboard</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 12 }}>
              <Card title="Total Tasks" value={data.totals.total} />
              <Card title={`✅ Completed (${data.percentages.completed}%)`} value={data.totals.completed} />
              <Card title={`🔄 In Progress (${data.percentages.inProgress}%)`} value={data.totals.inProgress} />
              <Card title={`⏳ Pending (${data.percentages.pending}%)`} value={data.totals.pending} />
              <Card title={`⚠️ Late (${data.percentages.late}%)`} value={data.totals.late} />
            </div>
          </section>

          {/* 4) Optional – Task Distribution by Role (UI only) */}
          {roleDistribution.length > 0 && (
            <section style={{ marginTop: 16 }}>
              <h3 style={{ marginTop: 0 }}>Task Distribution by Role</h3>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", maxWidth: 520, borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={th}>Role</th>
                      <th style={th}>Total Tasks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roleDistribution.map((r) => (
                      <tr key={r.role}>
                        <td style={td}>{r.role}</td>
                        <td style={td}>{r.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 5) Footer */}
          <footer style={{ marginTop: 24, color: "#666", fontSize: 12 }}>
            Generated by: Owner Account – Sahitha Printers • For internal use only
          </footer>
        </>
      )}
    </div>
  );
}

/* ---------------------------- small UI ---------------------------- */
const th = { textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: "8px" };
const td = { borderBottom: "1px solid #f3f4f6", padding: "8px" };

function Card({ title, value }) {
  return (
    <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: "12px" }}>
      <div style={{ fontSize: 12, color: "#6b7280" }}>{title}</div>
      <div style={{ fontSize: 22, fontWeight: 700 }}>{value}</div>
    </div>
  );
}
