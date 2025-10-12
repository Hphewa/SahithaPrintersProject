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
    <div className="min-h-screen bg-[#F3F5F8] px-5 py-6">
      <div className="mx-auto w-full max-w-6xl">
        {/* ======================= Header ======================= */}
        <div className="sticky top-0 z-10 mb-4 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 shadow-md">
          <header className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between px-5 py-4">
            <div>
              <h2 className="m-0 text-2xl md:text-3xl font-semibold text-[#0B2A6B]">
                Task Management Report
              </h2>
              <div className="text-sm text-slate-600">Sahitha Printers – Owner View</div>
              <div className="text-xs text-slate-500">{nowString()}</div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select value={dateBy} onChange={(e) => setDateBy(e.target.value)}>
                <option value="created">Created date</option>
                <option value="due">Due date</option>
              </Select>

              <InputDate value={from} onChange={(e) => setFrom(e.target.value)} />
              <InputDate value={to} onChange={(e) => setTo(e.target.value)} />

              <Button onClick={fetchReport} disabled={loading}>
                {loading ? "Loading…" : "Refresh"}
              </Button>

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
            <section className="mt-2">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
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
                <StatCard title={`Late (${data.percentages.late}%)`} value={data.totals.late} />
              </div>
            </section>

            {/* Employee-wise Task Summary */}
            <Section title="Employee-wise Task Summary">
              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-0 bg-white rounded-xl ring-1 ring-slate-200 overflow-hidden">
                  <thead>
                    <tr className="bg-slate-50">
                      {[
                        "Employee Name",
                        "Role",
                        "Total Tasks",
                        "Completed",
                        "In Progress",
                        "Pending",
                        "Late Tasks",
                      ].map((h) => (
                        <th
                          key={h}
                          className="text-left py-3 px-3 text-slate-700 text-sm font-medium border-b border-slate-200 whitespace-nowrap"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.byEmployee.map((r) => (
                      <tr key={r.employeeId} className="bg-white">
                        <td className="py-3 px-3 border-b border-slate-100 text-slate-800">
                          {r.employeeName}
                        </td>
                        <td className="py-3 px-3 border-b border-slate-100 text-slate-700">
                          {r.role}
                        </td>
                        <td className="py-3 px-3 border-b border-slate-100 text-slate-800 font-mono">
                          {r.total}
                        </td>
                        <td className="py-3 px-3 border-b border-slate-100 text-slate-800 font-mono">
                          {r.completed}
                        </td>
                        <td className="py-3 px-3 border-b border-slate-100 text-slate-800 font-mono">
                          {r.in_progress}
                        </td>
                        <td className="py-3 px-3 border-b border-slate-100 text-slate-800 font-mono">
                          {r.pending}
                        </td>
                        <td className="py-3 px-3 border-b border-slate-100 text-slate-800 font-mono">
                          {r.late}
                        </td>
                      </tr>
                    ))}
                    {!data.byEmployee.length && (
                      <tr>
                        <td className="py-3 px-3 text-slate-600" colSpan={7}>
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
                <div className="overflow-x-auto">
                  <table className="w-full max-w-lg border-separate border-spacing-0 bg-white rounded-xl ring-1 ring-slate-200 overflow-hidden">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="text-left py-3 px-3 text-slate-700 text-sm font-medium border-b border-slate-200">
                          Role
                        </th>
                        <th className="text-left py-3 px-3 text-slate-700 text-sm font-medium border-b border-slate-200">
                          Total Tasks
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {roleDistribution.map((r) => (
                        <tr key={r.role}>
                          <td className="py-3 px-3 border-b border-slate-100 text-slate-800">
                            {r.role}
                          </td>
                          <td className="py-3 px-3 border-b border-slate-100 text-slate-800 font-mono">
                            {r.total}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            )}

            {/* Footer */}
            <footer className="mt-6 text-center text-xs text-slate-600">
              Generated by: Owner Account – Sahitha Printers • For internal use only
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
    <section className="mt-4 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 shadow-md">
      <div className="px-5 py-3 border-b border-slate-200 text-[#0B2A6B] font-medium">
        {title}
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

function Button({ children, ...props }) {
  return (
    <button
      {...props}
      className={`rounded-full bg-[#0B2A6B] px-4 py-2 text-white font-semibold shadow-sm hover:opacity-95 disabled:opacity-60`}
    >
      {children}
    </button>
  );
}

function RedButton({ children, ...props }) {
  return (
    <button
      {...props}
      className="rounded-full bg-[#DC2626] px-4 py-2 text-white font-semibold shadow-sm hover:opacity-95 disabled:opacity-60"
    >
      {children}
    </button>
  );
}

function Select(props) {
  return (
    <select
      {...props}
      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-800 outline-none focus:ring-2 focus:ring-[#0B2A6B]/30 focus:border-[#0B2A6B]"
    />
  );
}

function InputDate(props) {
  return (
    <input
      type="date"
      {...props}
      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-800 outline-none focus:ring-2 focus:ring-[#0B2A6B]/30 focus:border-[#0B2A6B]"
    />
  );
}

function StatCard({ title, value }) {
  return (
    <div className="rounded-2xl bg-white px-4 py-4 ring-1 ring-slate-200 shadow-sm">
      <div className="text-xs text-slate-600">{title}</div>
      <div className="text-2xl font-semibold text-[#0B2A6B]">{value}</div>
    </div>
  );
}

function EmptyState({ label, hint }) {
  return (
    <div className="rounded-2xl bg-white px-6 py-6 text-center text-[#0B2A6B] ring-1 ring-slate-200 shadow-sm">
      <div className="font-semibold">{label}</div>
      {hint ? <div className="mt-1 text-slate-600">{hint}</div> : null}
    </div>
  );
}
