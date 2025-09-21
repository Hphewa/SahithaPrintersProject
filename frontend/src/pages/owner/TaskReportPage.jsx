// frontend/src/pages/owner/TaskReportPage.jsx
import { useEffect, useMemo, useState } from "react";

/* ------------------ helpers: auth + base url ------------------ */
const API_BASE = process.env.REACT_APP_API_BASE_URL || "http://localhost:5000";
const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";
const WHITE = "#FFFFFF";
const RED = "#DC2626";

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
  return (
    d.toLocaleDateString() +
    " – " +
    d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  );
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
      a.download = `task-report_${new Date().toISOString().slice(0, 10)}.pdf`;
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
      k === "designer"
        ? "Designer"
        : k === "worker"
        ? "Worker"
        : k === "delivery"
        ? "Delivery"
        : k.charAt(0).toUpperCase() + k.slice(1);
    return Array.from(map.entries()).map(([k, v]) => ({
      role: label(k),
      total: v,
    }));
  }, [data]);

  /* ---------------------------- UI ---------------------------- */
  return (
    <div
      style={{
        minHeight: "100vh",
        background: SOFT,
        padding: "20px",
      }}
    >
      <div
        style={{
          maxWidth: 1100,
          margin: "0 auto",
        }}
      >
        {/* ======================= Header ======================= */}
        <div
          style={{
            position: "sticky",
            top: 0,
            zIndex: 10,
            marginBottom: 16,
            background: WHITE,
            border: `1px solid ${SOFT}`,
            borderRadius: 16,
            boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
          }}
        >
          <header
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "16px 18px",
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  color: NAVY,
                  letterSpacing: 0.2,
                }}
              >
                Task Management Report
              </h2>
              <div
                style={{
                  color: NAVY,
                  opacity: 0.8,
                  fontSize: 12,
                  marginTop: 2,
                }}
              >
                Sahitha Printers – Owner View
              </div>
              <div
                style={{
                  color: NAVY,
                  opacity: 0.6,
                  fontSize: 12,
                  marginTop: 2,
                }}
              >
                {nowString()}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                gap: 8,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <Select
                value={dateBy}
                onChange={(e) => setDateBy(e.target.value)}
              >
                <option value="created">Created date</option>
                <option value="due">Due date</option>
              </Select>

              <InputDate value={from} onChange={(e) => setFrom(e.target.value)} />
              <InputDate value={to} onChange={(e) => setTo(e.target.value)} />

              <Button onClick={fetchReport} disabled={loading}>
                {loading ? "Loading…" : "Refresh"}
              </Button>

              {/* 🔴 Red download button */}
              <RedButton onClick={downloadPDF} disabled={!data}>
                Download PDF
              </RedButton>
            </div>
          </header>
        </div>

        {/* =================== Content Sections =================== */}
        {!data && (
          <EmptyState
            label={loading ? "Loading…" : "No data"}
            hint={!loading ? "Adjust the filters and click Refresh." : ""}
          />
        )}

        {data && (
          <>
            {/* Summary cards */}
            <section style={{ marginTop: 6 }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(5,1fr)",
                  gap: 12,
                }}
              >
                <StatCard title="Total Tasks" value={data.totals.total} />
                <StatCard
                  title={`Completed (${data.percentages.completed}%)`}
                  value={data.totals.completed}
                />
                <StatCard
                  title={`In Progress (${data.percentages.inProgress}%)`}
                  value={data.totals.inProgress}
                />
                <StatCard
                  title={`Pending (${data.percentages.pending}%)`}
                  value={data.totals.pending}
                />
                <StatCard
                  title={`Late (${data.percentages.late}%)`}
                  value={data.totals.late}
                />
              </div>
            </section>

            {/* Employee-wise Task Summary */}
            <Section title="Employee-wise Task Summary">
              <div style={{ overflowX: "auto" }}>
                <table style={table}>
                  <thead>
                    <tr>
                      {[
                        "Employee Name",
                        "Role",
                        "Total Tasks",
                        "Completed",
                        "In Progress",
                        "Pending",
                        "Late Tasks",
                      ].map((h) => (
                        <th key={h} style={th}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.byEmployee.map((r) => (
                      <tr key={r.employeeId} style={row}>
                        <td style={td}>{r.employeeName}</td>
                        <td style={td}>{r.role}</td>
                        <td style={tdMono}>{r.total}</td>
                        <td style={tdMono}>{r.completed}</td>
                        <td style={tdMono}>{r.in_progress}</td>
                        <td style={tdMono}>{r.pending}</td>
                        <td style={tdMono}>{r.late}</td>
                      </tr>
                    ))}
                    {!data.byEmployee.length && (
                      <tr>
                        <td style={td} colSpan={7}>
                          No tasks in this period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Section>

            {/* Role Distribution (optional) */}
            {roleDistribution.length > 0 && (
              <Section title="Task Distribution by Role">
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{ ...table, maxWidth: 520, marginLeft: 0 }}
                  >
                    <thead>
                      <tr>
                        <th style={th}>Role</th>
                        <th style={th}>Total Tasks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {roleDistribution.map((r) => (
                        <tr key={r.role} style={row}>
                          <td style={td}>{r.role}</td>
                          <td style={tdMono}>{r.total}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            )}

            {/* Footer */}
            <footer
              style={{
                marginTop: 24,
                color: NAVY,
                opacity: 0.7,
                fontSize: 12,
                textAlign: "center",
              }}
            >
              Generated by: Owner Account – Sahitha Printers • For internal use
              only
            </footer>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------------------- UI bits ---------------------------- */

function Section({ title, children }) {
  return (
    <section
      style={{
        marginTop: 16,
        background: WHITE,
        border: `1px solid ${SOFT}`,
        borderRadius: 16,
        boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
      }}
    >
      <div
        style={{
          padding: "14px 18px",
          borderBottom: `1px solid ${SOFT}`,
          color: NAVY,
          fontWeight: 600,
        }}
      >
        {title}
      </div>
      <div style={{ padding: "14px 18px" }}>{children}</div>
    </section>
  );
}

function Button({ children, ...props }) {
  return (
    <button
      {...props}
      style={{
        background: NAVY,
        color: WHITE,
        border: `1px solid ${NAVY}`,
        borderRadius: 10,
        padding: "10px 14px",
        fontWeight: 600,
        cursor: "pointer",
        opacity: props.disabled ? 0.6 : 1,
      }}
    >
      {children}
    </button>
  );
}

function RedButton({ children, ...props }) {
  return (
    <button
      {...props}
      style={{
        background: RED,
        color: WHITE,
        border: `1px solid ${RED}`,
        borderRadius: 10,
        padding: "10px 14px",
        fontWeight: 700,
        cursor: "pointer",
        opacity: props.disabled ? 0.6 : 1,
      }}
    >
      {children}
    </button>
  );
}

function Select(props) {
  return (
    <select
      {...props}
      style={{
        background: WHITE,
        color: NAVY,
        border: `1px solid ${NAVY}`,
        borderRadius: 10,
        padding: "10px 12px",
        fontWeight: 600,
      }}
    />
  );
}

function InputDate(props) {
  return (
    <input
      type="date"
      {...props}
      style={{
        background: WHITE,
        color: NAVY,
        border: `1px solid ${NAVY}`,
        borderRadius: 10,
        padding: "10px 12px",
        fontWeight: 600,
      }}
    />
  );
}

function StatCard({ title, value }) {
  return (
    <div
      style={{
        background: WHITE,
        border: `1px solid ${SOFT}`,
        borderRadius: 16,
        padding: "14px",
        boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
      }}
    >
      <div style={{ fontSize: 12, color: NAVY, opacity: 0.7 }}>{title}</div>
      <div style={{ fontSize: 24, fontWeight: 800, color: NAVY }}>{value}</div>
    </div>
  );
}

function EmptyState({ label, hint }) {
  return (
    <div
      style={{
        background: WHITE,
        border: `1px solid ${SOFT}`,
        borderRadius: 16,
        padding: "24px",
        textAlign: "center",
        color: NAVY,
      }}
    >
      <div style={{ fontWeight: 700 }}>{label}</div>
      {hint ? <div style={{ opacity: 0.7, marginTop: 4 }}>{hint}</div> : null}
    </div>
  );
}

/* --------------------------- table styles --------------------------- */
const table = {
  width: "100%",
  borderCollapse: "separate",
  borderSpacing: 0,
  background: WHITE,
  border: `1px solid ${SOFT}`,
  borderRadius: 12,
  overflow: "hidden",
};

const th = {
  textAlign: "left",
  padding: "10px 12px",
  background: SOFT,
  color: NAVY,
  fontWeight: 700,
  borderBottom: `1px solid ${SOFT}`,
  whiteSpace: "nowrap",
};

const row = {
  background: WHITE,
};

const td = {
  padding: "10px 12px",
  borderBottom: `1px solid ${SOFT}`,
  color: NAVY,
};

const tdMono = {
  ...td,
  fontFamily:
    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
};
