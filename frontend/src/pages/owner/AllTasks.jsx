// frontend/src/pages/owner/AllTasks.jsx
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { listAllTasks, fetchAssigneesByType } from "../../services/api";

/* ---------- Theme ---------- */
const NAVY = "#0B2A6B",
  SOFT = "#F3F5F8",
  RED = "#DC2626",
  GREEN = "#16A34A",
  INDIGO = "#3730A3",
  GRAY = "#6B7280",
  BORDER = "#E9EDF1",
  WHITE = "#FFFFFF";

/* ---------- Chips ---------- */
const prioChip = (p) => {
  const k = String(p || "").toLowerCase();
  if (k === "high") return { bg: "#FEF2F2", text: RED, b: "#FECACA", label: "high" };
  if (k === "medium") return { bg: "#EEF2FF", text: INDIGO, b: "#E0E7FF", label: "medium" };
  if (k === "low") return { bg: "#F3F4F6", text: GRAY, b: "#E5E7EB", label: "low" };
  return { bg: SOFT, text: NAVY, b: SOFT, label: p || "-" };
};
const statusChip = (s) => {
  const k = String(s || "").toLowerCase();
  if (k === "done") return { bg: "#ECFDF5", text: GREEN, b: "#DCFCE7", label: "done" };
  if (k === "in_progress") return { bg: "#FFFBEB", text: "#D97706", b: "#FEF3C7", label: "in progress" };
  if (k === "assigned") return { bg: "#EEF2FF", text: INDIGO, b: "#E0E7FF", label: "assigned" };
  if (k === "blocked") return { bg: "#FEF2F2", text: RED, b: "#FEE2E2", label: "blocked" };
  return { bg: "#F3F4F6", text: GRAY, b: "#E5E7EB", label: k || "-" };
};
const fmt = (d) => (d ? new Date(d).toLocaleDateString() : "-");

/* ---------- Workload model ---------- */
const ACTIVE = new Set(["assigned", "in_progress", "blocked"]); // EXCLUDE done/cancelled
const weights = { high: 3, medium: 2, low: 1 };
const defaultCapacityPoints = 12;

// map role → task type to count for them (keeps things fair)
function roleToTaskType(role) {
  const r = String(role || "").toLowerCase();
  if (r.includes("design")) return "designing";
  if (r.includes("print") || r.includes("worker")) return "printing";
  if (r.includes("deliver")) return "delivery";
  return ""; // unknown role → skip type filter
}

export default function AllTasks() {
  const [params, setParams] = useSearchParams();

  /* Filters (Priority + Assignee) */
  const [priority, setPriority] = useState(params.get("priority") || "");
  const [assignee, setAssignee] = useState(params.get("assignee") || "");

  /* Data */
  const [assignees, setAssignees] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  /* Drawer */
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedAssigneeId, setSelectedAssigneeId] = useState(null);

  /* Fetch assignees (merge both groups) */
  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const a = await fetchAssigneesByType("designing");
        const b = await fetchAssigneesByType("printing");
        const seen = new Set();
        const merged = [];
        [...(a || []), ...(b || [])].forEach((x) => {
          if (!x?._id || seen.has(x._id)) return;
          seen.add(x._id);
          merged.push(x);
        });
        if (!cancel) setAssignees(merged);
      } catch {
        if (!cancel) setAssignees([]);
      }
    })();
    return () => { cancel = true; };
  }, []);

  /* Load tasks */
  async function load() {
    setBusy(true);
    setErr("");
    try {
      const query = { priority, assignee, page: 1, pageSize: 5000, sort: "priorityThenDue" };
      const { data } = await listAllTasks(query);
      setTasks(data || []);
      setParams(new URLSearchParams({ priority, assignee }), { replace: true });
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
      setTasks([]);
    } finally { setBusy(false); }
  }
  useEffect(() => { load(); }, []); // eslint-disable-line
  useEffect(() => { load(); }, [priority, assignee]); // eslint-disable-line

  /* Aggregate by assignee — ACTIVE only + relevant type */
  const peopleAgg = useMemo(() => {
    const by = new Map();

    // seed everyone so users with 0 active tasks still show up
    assignees.forEach(a => {
      by.set(a._id, {
        _id: a._id, name: a.name || "Unassigned", role: a.role || "-",
        high: 0, medium: 0, low: 0, total: 0, tasks: []
      });
    });

    for (const t of tasks) {
      const st = String(t.status || "").toLowerCase();
      if (!ACTIVE.has(st)) continue;                 // <-- ignore done/cancelled

      const pr = String(t.priority || "").toLowerCase();
      if (priority && pr !== priority) continue;     // page filter

      const person = t.assignedTo;
      const pid = person?._id;
      if (!pid) continue;

      // only count tasks of that role's type (designing for designers, printing for workers)
      const relType = roleToTaskType(person?.role);
      if (relType && t.type !== relType) continue;

      const bucket = by.get(pid);
      if (!bucket) continue;

      if (pr === "high") bucket.high += 1;
      else if (pr === "medium") bucket.medium += 1;
      else bucket.low += 1;

      bucket.total += 1;
      bucket.tasks.push(t);
    }

    return Array.from(by.values())
      .map((p) => {
        const pts = 3 * p.high + 2 * p.medium + 1 * p.low;
        const pct = Math.min(100, Math.round((100 * pts) / defaultCapacityPoints));
        return { ...p, weighted: pts, loadPct: pct };
      })
      .sort((a, b) => b.loadPct - a.loadPct || a.name.localeCompare(b.name));
  }, [tasks, assignees, priority]);

  /* KPIs */
  const kpis = useMemo(() => {
    const people = peopleAgg.length;
    const totals = peopleAgg.reduce(
      (acc, p) => {
        acc.tasks += p.total; acc.high += p.high; acc.med += p.medium; acc.low += p.low;
        return acc;
      }, { tasks: 0, high: 0, med: 0, low: 0 }
    );
    const avg = people ? Math.round((totals.tasks / people) * 10) / 10 : 0;
    return { people, ...totals, avg };
  }, [peopleAgg]);

  const selected = useMemo(
    () => peopleAgg.find((p) => p._id === selectedAssigneeId),
    [peopleAgg, selectedAssigneeId]
  );

  return (
    <div className="min-h-screen" style={{ background: SOFT }}>
      <div className="max-w-6xl mx-auto px-4 py-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-semibold" style={{ color: NAVY }}>Workload</h2>
          <button className="btn btn-sm" style={{ borderColor: NAVY, color: NAVY, background: WHITE }} onClick={load} disabled={busy}>
            {busy ? "Loading…" : "Refresh"}
          </button>
        </div>

        {/* Filters */}
        <div className="rounded-xl p-3 mb-4 sticky top-0 z-10" style={{ background: WHITE, border: `1px solid ${BORDER}` }}>
          <div className="grid md:grid-cols-2 gap-2">
            <select className="select select-bordered" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="">priority: all</option>
              <option value="high">high</option>
              <option value="medium">medium</option>
              <option value="low">low</option>
            </select>
            <select className="select select-bordered" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              <option value="">assignee: all</option>
              {assignees.map((a) => (
                <option key={a._id} value={a._id}>{a.name} • {a.role}</option>
              ))}
            </select>
          </div>
        </div>

        {err && <div className="alert alert-error mb-3">{err}</div>}

        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <KpiCard label="People" value={kpis.people} />
          <KpiCard label="Tasks" value={kpis.tasks} />
          <KpiCard label="High-priority" value={kpis.high} />
          <KpiCard label="Avg / person" value={kpis.avg} />
        </div>

        {/* People Cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
          {peopleAgg.map((p) => (
            <PersonCard key={p._id} person={p} onView={() => { setSelectedAssigneeId(p._id); setDrawerOpen(true); }} />
          ))}
          {!peopleAgg.length && !busy && (
            <div className="col-span-full p-8 text-center opacity-70 rounded-2xl" style={{ background: WHITE, border: `1px solid ${BORDER}` }}>
              No data matches your filters.
            </div>
          )}
        </div>

        {/* Heatmap */}
        {!!peopleAgg.length && (
          <div className="rounded-2xl bg-white shadow-sm overflow-x-auto" style={{ border: `1px solid ${BORDER}` }}>
            <table className="table w-full">
              <thead style={{ background: SOFT, color: NAVY }}>
                <tr className="text-xs uppercase">
                  <th>Assignee</th>
                  <th className="text-right">High</th>
                  <th className="text-right">Medium</th>
                  <th className="text-right">Low</th>
                  <th className="text-right">Total</th>
                  <th className="text-right">Load</th>
                </tr>
              </thead>
              <tbody>
                {peopleAgg.map((p) => (
                  <tr key={p._id}>
                    <td className="whitespace-nowrap">{p.name} <span className="opacity-60">• {p.role}</span></td>
                    <HeatCell n={p.high} tone="high"   onClick={() => { setSelectedAssigneeId(p._id); setDrawerOpen(true); }} />
                    <HeatCell n={p.medium} tone="medium" onClick={() => { setSelectedAssigneeId(p._id); setDrawerOpen(true); }} />
                    <HeatCell n={p.low} tone="low"     onClick={() => { setSelectedAssigneeId(p._id); setDrawerOpen(true); }} />
                    <td className="text-right">{p.total}</td>
                    <td className="text-right">{p.loadPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Drawer */}
        {drawerOpen && selected && (
          <div className="fixed inset-0 z-20">
            <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.25)" }} onClick={() => setDrawerOpen(false)} />
            <div className="absolute top-0 right-0 h-full w-full sm:w-[480px] bg-white shadow-xl p-4 overflow-y-auto" style={{ borderLeft: `1px solid ${BORDER}` }}>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div className="text-sm opacity-70">Assignee</div>
                  <div className="text-lg font-semibold" style={{ color: NAVY }}>
                    {selected.name} <span className="opacity-60 text-sm">• {selected.role}</span>
                  </div>
                </div>
                <button className="btn btn-sm" onClick={() => setDrawerOpen(false)}>Close</button>
              </div>

              <div className="mb-3">
                <div className="mb-2 text-sm opacity-70">Workload</div>
                <StackedBar high={selected.high} medium={selected.medium} low={selected.low} />
                <div className="mt-2 text-sm">
                  <strong>{selected.loadPct}%</strong> load • High {selected.high} • Medium {selected.medium} • Low {selected.low}
                </div>
              </div>

              <div className="rounded-xl" style={{ border: `1px solid ${BORDER}`, background: WHITE }}>
                <div className="p-3 border-b" style={{ borderColor: BORDER, color: NAVY }}>
                  Tasks ({selected.total})
                </div>
                <div className="max-h-[70vh] overflow-y-auto">
                  <table className="table">
                    <thead>
                      <tr className="text-xs uppercase" style={{ background: SOFT, color: NAVY }}>
                        <th>Title</th>
                        <th>Priority</th>
                        <th>Due</th>
                        <th>Status</th>
                        <th>Order</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.tasks.map((t) => {
                        const pr = prioChip(t.priority);
                        const st = statusChip(t.status);
                        return (
                          <tr key={t._id}>
                            <td className="max-w-[220px] truncate">{t.title}</td>
                            <td>
                              <span className="px-2 py-1 rounded-full text-xs font-medium" style={{ background: pr.bg, color: pr.text, border: `1px solid ${pr.b}` }}>
                                {pr.label}
                              </span>
                            </td>
                            <td>{fmt(t.dueDate)}</td>
                            <td>
                              <span className="px-2 py-1 rounded-full text-xs font-medium" style={{ background: st.bg, color: st.text, border: `1px solid ${st.b}` }}>
                                {st.label}
                              </span>
                            </td>
                            <td className="font-mono">{t?.orderId?.orderNo || "-"}</td>
                          </tr>
                        );
                      })}
                      {!selected.tasks.length && (
                        <tr><td colSpan={5} className="p-6 text-center opacity-70">No active tasks for this person.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-3 text-xs opacity-70">
                * Only active tasks are counted (assigned / in progress / blocked). Done and cancelled do not affect load.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Small Components ---------- */

function KpiCard({ label, value }) {
  return (
    <div className="rounded-2xl p-4" style={{ background: WHITE, border: `1px solid ${BORDER}` }}>
      <div className="text-sm opacity-70">{label}</div>
      <div className="text-2xl font-semibold" style={{ color: NAVY }}>{value}</div>
    </div>
  );
}

function PersonCard({ person, onView }) {
  const totalPoints = person.high * weights.high + person.medium * weights.medium + person.low * weights.low;
  return (
    <div className="rounded-2xl p-4 flex flex-col gap-3" style={{ background: WHITE, border: `1px solid ${BORDER}` }}>
      <div className="flex items-center justify-between">
        <div>
          <div className="font-semibold" style={{ color: NAVY }}>{person.name}</div>
          <div className="text-sm opacity-60">{person.role}</div>
        </div>
        <div className="text-right">
          <div className="text-xl font-semibold" style={{ color: NAVY }}>{person.loadPct}%</div>
          <div className="text-xs opacity-60">load</div>
        </div>
      </div>

      <StackedBar high={person.high} medium={person.medium} low={person.low} />

      <div className="flex items-center gap-2 text-sm">
        <BadgeCount tone="high" n={person.high} />
        <BadgeCount tone="medium" n={person.medium} />
        <BadgeCount tone="low" n={person.low} />
        <div className="ml-auto text-sm opacity-70">
          {person.total} tasks • {totalPoints} pts
        </div>
      </div>

      <div className="flex">
        <button className="btn btn-sm text-white" style={{ background: NAVY, borderColor: NAVY }} onClick={onView}>
          View tasks
        </button>
      </div>
    </div>
  );
}

function StackedBar({ high = 0, medium = 0, low = 0 }) {
  const total = high + medium + low || 1;
  const wHigh = Math.round((high / total) * 100);
  const wMed = Math.round((medium / total) * 100);
  const wLow = Math.max(0, 100 - wHigh - wMed);

  const cHigh = prioChip("high"), cMed = prioChip("medium"), cLow = prioChip("low");

  return (
    <div style={{ width: "100%", height: 10, borderRadius: 999, background: SOFT, overflow: "hidden" }}>
      <div style={{ width: `${wHigh}%`, height: "100%", background: cHigh.b, display: "inline-block" }} />
      <div style={{ width: `${wMed}%`, height: "100%", background: cMed.b, display: "inline-block" }} />
      <div style={{ width: `${wLow}%`, height: "100%", background: cLow.b, display: "inline-block" }} />
    </div>
  );
}

function BadgeCount({ tone, n }) {
  const c = prioChip(tone);
  return (
    <span className="px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: c.bg, color: c.text, border: `1px solid ${c.b}` }}>
      {c.label}: {n}
    </span>
  );
}

function HeatCell({ n, tone, onClick }) {
  const alpha = n === 0 ? 0.08 : n === 1 ? 0.18 : n === 2 ? 0.28 : n === 3 ? 0.38 : 0.48;
  return (
    <td className="text-right">
      <button className="px-2 py-1 rounded-md" style={{ background: `rgba(11,42,107,${alpha})`, color: "white" }} onClick={onClick} title="Click to open tasks">
        {n}
      </button>
    </td>
  );
}
