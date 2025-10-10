// frontend/src/pages/work/MyTasks.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { listMyTasks, updateTask, getCurrentUser } from "../../services/api";
import TaskDetailsModal from "./TaskDetailsModal";
import TaskUsageModal from "./TaskUsageModal";

/** Brand colors */
const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";
const WHITE = "#FFFFFF";
const DANGER = "#E5484D";

/* ---------- helpers ---------- */
function fmtDate(d) {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "-" : x.toLocaleDateString();
}
function daysLeft(due) {
  if (!due) return null;
  const x = new Date(due), t = new Date();
  x.setHours(0,0,0,0); t.setHours(0,0,0,0);
  return Math.round((x - t) / (1000*60*60*24));
}
function pick(o, keys, f = "") {
  for (const k of keys) if (o?.[k]) return o[k];
  return f;
}
function prodName(o) {
  const q = o?.quotationId;
  const p = q?.productId || q?.product;
  return pick(p, ["name", "productName"], "-");
}
function sizeLabel(o) {
  const s = o?.quotationId?.sizeId;
  if (!s) return "-";
  return s?.label || s?.name || `${s?.width || ""}x${s?.height || ""}`.replace(/^x$/, "-");
}
function colorMode(o) { return pick(o?.quotationId, ["colorMode","color_mode"], "-"); }
function sides(o) { return String(pick(o?.quotationId, ["sides"], "-")); }

/* ---------- tiny atoms (Tailwind components) ---------- */
function Chip({ children, tone="default" }) {
  const base = "inline-flex items-center h-6 px-2.5 rounded-full text-xs font-medium";
  const variants = {
    default: `${base} text-[${NAVY}] border border-slate-200 bg-white`,
    soft:    `${base} text-[${NAVY}] border border-slate-200 bg-slate-50`,
  };
  return <span className={variants[tone]}>{children}</span>;
}
function DueBadge({ due }) {
  const d = daysLeft(due);
  if (d == null) return null;
  return <Chip tone="soft">{d < 0 ? "overdue" : d === 0 ? "today" : `${d}d`}</Chip>;
}
function LabelVal({ label, value }) {
  return (
    <div className="grid gap-1 min-w-0">
      <div className="text-xs text-[color:var(--navy,theme(colors.slate.700))] opacity-70">{label}</div>
      <div className="font-semibold text-[color:var(--navy)] truncate" style={{["--navy"]: NAVY}} title={String(value||"")}>
        {value}
      </div>
    </div>
  );
}
function StatusChip({ status }) {
  const map = {
    assigned: { text: "assigned", bg: "bg-slate-50" },
    in_progress: { text: "in progress", bg: "bg-amber-50" },
    done: { text: "done", bg: "bg-emerald-50" },
    blocked: { text: "blocked", bg: "bg-rose-50" },
    cancelled: { text: "cancelled", bg: "bg-slate-100" },
  }[status] || { text: status, bg: "bg-slate-50" };
  return <span className={`inline-flex h-6 items-center rounded-full border border-slate-200 px-2.5 text-xs font-medium text-[${NAVY}] ${map.bg}`}>{map.text}</span>;
}
function PriorityChip({ p }) {
  const text = p === "high" ? "high" : p === "low" ? "low" : (p || "-");
  return <Chip title="Priority">{text}</Chip>;
}

/* Buttons: primary, soft, outline navy, outline danger */
function Btn({ children, onClick, disabled, variant="primary", size="md", icon }) {
  const sizes = {
    sm: "h-8 px-3 text-sm",
    md: "h-9 px-4 text-sm",
    lg: "h-10 px-5 text-base",
  }[size];

  const base = `inline-flex items-center gap-2 rounded-full font-medium transition
                focus:outline-none focus-visible:ring-4 focus-visible:ring-[rgba(11,42,107,.14)]
                disabled:opacity-50 disabled:cursor-not-allowed ${sizes}`;

  const variants = {
    primary: `${base} text-white bg-[${NAVY}] hover:bg-[#0A245E]`,
    soft: `${base} text-[${NAVY}] bg-slate-50 hover:bg-slate-100 border border-slate-200`,
    outlineNavy: `${base} text-[${NAVY}] border border-[${NAVY}] bg-white hover:bg-slate-50`,
    outlineDanger: `${base} text-[${DANGER}] border border-[${DANGER}] bg-white hover:bg-rose-50`,
  };

  return (
    <button onClick={onClick} disabled={disabled} className={variants[variant]}>
      {icon && <span className="leading-none">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}

/* Segmented tabs like screenshot */
const tabs = [
  { key: "active", label: "Active" },
  { key: "blocked", label: "Blocked" },
  { key: "overdue", label: "Overdue" }, // derived in UI only
  { key: "done", label: "Done" },
  { key: "all", label: "All" },
];
function Segments({ value, onChange }) {
  return (
    <div className="inline-flex rounded-full border border-slate-200 bg-white p-1">
      {tabs.map((t) => {
        const active = value === t.key;
        return (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            className={`px-3.5 h-8 rounded-full text-sm transition
                       ${active ? `bg-[${SOFT}] text-[${NAVY}]` : "text-slate-600 hover:bg-slate-50"}`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- page ---------- */
export default function MyTasks() {
  const me = getCurrentUser();

  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(false);
  const [activeTask, setActiveTask] = useState(null);
  const [openUsage, setOpenUsage] = useState(false);
  const [usageTask, setUsageTask] = useState(null);

  const [sp, setSP] = useSearchParams();
  const [q, _setQ] = useState(sp.get("q") || "");
  const [filter, _setFilter] = useState(sp.get("filter") || "active");

  const searchRef = useRef(null);
  const debounceRef = useRef(null);

  const load = useCallback(async () => {
    setBusy(true); setErr("");
    try { setRows(await listMyTasks() || []); }
    catch (e) { setErr(e?.response?.data?.message || e.message); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "/" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault(); searchRef.current?.focus();
      }
      if ((e.key === "r" || e.key === "R") && !e.metaKey && !e.ctrlKey) load();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [load]);

  const heading = useMemo(() => {
    const hasD = rows.some((t) => t.type === "designing");
    const hasP = rows.some((t) => t.type === "printing");
    if (hasD && !hasP) return "Designing Tasks";
    if (hasP && !hasD) return "Printing Tasks";
    return "Assigned Tasks";
  }, [rows]);

  // derived list, including “overdue” tab
  const data = useMemo(() => {
    let f = rows;
    if (filter === "active")
      f = rows.filter((t) => !["done", "cancelled"].includes(t.status) && t.status !== "blocked");
    else if (filter === "blocked")
      f = rows.filter((t) => t.status === "blocked");
    else if (filter === "done")
      f = rows.filter((t) => t.status === "done");
    else if (filter === "overdue")
      f = rows.filter((t) => (daysLeft(t.dueDate) ?? 99999) < 0);

    if (q) {
      f = f.filter((t) => {
        const o = t.orderId || {};
        const hay = [t.title, o.orderNo, prodName(o), o?.customerId?.name, o?.customerId?.first_name]
          .join(" ")
          .toLowerCase();
        return hay.includes(q.toLowerCase());
      });
    }

    // order: overdue first, then nearest due, then high priority
    return [...f].sort((a, b) => {
      const da = daysLeft(a.dueDate) ?? 9e9;
      const db = daysLeft(b.dueDate) ?? 9e9;
      if ((da < 0) !== (db < 0)) return da < 0 ? -1 : 1;
      if (da !== db) return da - db;
      if (a.priority !== b.priority) return a.priority === "high" ? -1 : 1;
      return 0;
    });
  }, [rows, filter, q]);

  async function setStatus(task, status) {
    await updateTask(task._id, { status });
    await load();
  }
  function setFilter(v) {
    _setFilter(v);
    if (v) sp.set("filter", v);
    else sp.delete("filter");
    setSP(sp, { replace: true });
  }
  function setQ(v) {
    _setQ(v);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (v) sp.set("q", v); else sp.delete("q");
      setSP(sp, { replace: true });
    }, 250);
  }

  return (
    <div className="font-sans" style={{["--navy"]: NAVY}}>
      {/* Header toolbar */}
      <div className="sticky top-0 z-10 bg-gradient-to-b from-white/95 to-white/70 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 pt-5 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl md:text-2xl font-semibold text-[var(--navy)]">{heading}</h2>
              <p className="text-sm text-slate-500">Quick overview and shortcuts to keep work moving.</p>
            </div>
            <Btn variant="primary" size="lg" onClick={() => setFilter("active")}>
              View my tasks
            </Btn>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <Segments value={filter} onChange={setFilter} />
            <div className="flex items-center gap-2">
              <div className="relative">
                <input
                  ref={searchRef}
                  className="h-10 w-80 rounded-xl border border-slate-200 bg-white px-3 pr-8 text-sm text-slate-700 placeholder:text-slate-400 outline-none focus:ring-4 focus:ring-[rgba(11,42,107,.14)]"
                  placeholder="Search order / product / customer   ( / to focus )"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                {q && (
                  <button
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    onClick={() => setQ("")}
                    title="Clear"
                  >
                    ×
                  </button>
                )}
              </div>
              <Btn variant="soft" size="lg" onClick={load}>Refresh</Btn>
            </div>
          </div>
        </div>
        <div className="border-b border-slate-200" />
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-4 py-5">
        {busy && <div className="text-[var(--navy)] font-medium py-1.5">Loading…</div>}
        {err && (
          <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
            {err}
          </div>
        )}

        {!busy && data.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-10 text-center text-[var(--navy)]">
            <div className="text-lg font-semibold">No tasks found</div>
            <div className="text-sm text-slate-500">Try a different filter or clear the search.</div>
          </div>
        )}

        <div className="grid gap-3">
          {data.map((t) => {
            const o = t.orderId || {};
            const showUsage = t.status === "done";
            const d = daysLeft(t.dueDate);

            const leftAccent =
              t.status === "blocked"
                ? DANGER
                : t.status === "done"
                ? "#27AE60"
                : d < 0
                ? DANGER
                : d === 0
                ? "#F39C12"
                : NAVY;

            return (
              <div
                key={t._id}
                className="relative rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-md transition"
              >
                {/* left accent */}
                <div className="absolute left-0 top-0 h-full w-1 rounded-l-2xl" style={{ background: leftAccent }} />

                {/* header */}
                <div className="flex items-center justify-between gap-3 rounded-t-2xl border-b border-slate-100 bg-slate-50 px-4 py-3">
                  <div className="min-w-0 flex items-center gap-2">
                    <div className="max-w-[560px] truncate font-semibold text-[var(--navy)]">{t.title}</div>
                    <Chip>{o.orderNo || "-"}</Chip>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <PriorityChip p={t.priority} />
                    <StatusChip status={t.status} />
                    <DueBadge due={t.dueDate} />
                  </div>
                </div>

                {/* body */}
                <div className="grid grid-cols-1 gap-4 px-4 py-3 md:grid-cols-[1fr_auto]">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <LabelVal label="Product" value={prodName(o)} />
                    <LabelVal label="Size" value={sizeLabel(o)} />
                    <LabelVal label="Color / Sides" value={`${colorMode(o)} / ${sides(o)}`} />
                    <LabelVal label="Due date" value={fmtDate(t.dueDate)} />
                  </div>

                  {/* actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Btn
                      variant="primary"
                      onClick={() => { setActiveTask(t); setOpen(true); }}
                      icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                        <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      </svg>}
                    >
                      View
                    </Btn>

                    {showUsage && (
                      <Btn variant="soft" onClick={() => { setUsageTask(t); setOpenUsage(true); }}>
                        Usage
                      </Btn>
                    )}

                    {t.status !== "blocked" && (
                      <Btn variant="outlineDanger" onClick={() => setStatus(t, "blocked")}>
                        Block
                      </Btn>
                    )}
                    {t.status === "blocked" && (
                      <Btn variant="outlineNavy" onClick={() => setStatus(t, "in_progress")}>
                        Unblock
                      </Btn>
                    )}

                    {t.status !== "cancelled" && (
                      <Btn variant="outlineNavy" onClick={() => setStatus(t, "cancelled")}>
                        Cancel
                      </Btn>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modals */}
      <TaskDetailsModal
        open={open}
        task={activeTask}
        onClose={() => setOpen(false)}
        onStatusChange={async (status) => {
          if (!activeTask) return;
          await updateTask(activeTask._id, { status });
          await load();
        }}
        onSaveRemarks={async (remarks) => {
          if (!activeTask) return;
          await updateTask(activeTask._id, { remarks });
          await load();
        }}
      />
      <TaskUsageModal
        open={openUsage}
        task={usageTask}
        onClose={() => setOpenUsage(false)}
        onSaved={load}
      />
    </div>
  );
}
