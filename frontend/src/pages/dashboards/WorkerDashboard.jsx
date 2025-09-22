// frontend/src/pages/dashboards/WorkerDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { listMyTasks, getCurrentUser } from "../../services/api";

/** Small stat tile (like OM dashboard) */
function StatCard({ title, value, hint = "", onClick, tone = "default" }) {
  const valueClass = tone === "danger" ? "text-red-600" : "text-gray-800";
  return (
    <div
      className="card bg-white border shadow-sm hover:shadow-md transition cursor-pointer"
      onClick={onClick}
      role="button"
    >
      <div className="card-body">
        <div className="text-sm text-gray-500">{title}</div>
        <div className={`text-3xl font-semibold ${valueClass}`}>{value}</div>
        {hint && <div className="text-xs text-gray-500">{hint}</div>}
      </div>
    </div>
  );
}

/** Tiny gray/red chip used in the Recent list */
function Chip({ children, kind = "gray" }) {
  const map = {
    gray: "bg-gray-100 text-gray-700 border-gray-200",
    red: "bg-red-100 text-red-600 border-red-200",
  };
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${map[kind]}`}>
      {children}
    </span>
  );
}

export default function WorkerDashboard() {
  const navigate = useNavigate();
  const user = getCurrentUser();

  const [phase, setPhase] = useState("printing"); // designing | printing
  const [counts, setCounts] = useState({ active: 0, today: 0, blocked: 0, overdue: 0, done: 0 });
  const [all, setAll] = useState([]);

  useEffect(() => {
    (async () => {
      const list = await listMyTasks();
      const hasDesign = list.some((t) => t.type === "designing");
      const hasPrint  = list.some((t) => t.type === "printing");
      const inferred  = hasDesign && !hasPrint ? "designing" : hasPrint ? "printing" : "designing";
      setPhase(inferred);

      const today = new Date();
      const todayStr = today.toDateString();
      const mine = list.filter((t) => t.type === inferred);

      setCounts({
        active:  mine.filter((t) => !["done","cancelled"].includes(t.status)).length,
        blocked: mine.filter((t) => t.status === "blocked").length,
        today:   mine.filter((t) => t.dueDate && new Date(t.dueDate).toDateString() === todayStr).length,
        overdue: mine.filter(
          (t) => t.dueDate && new Date(t.dueDate) < today && !["done","cancelled"].includes(t.status)
        ).length,
        done: mine.filter((t) => t.status === "done").length,
      });

      setAll(list);
    })();
  }, []);

  const heading   = phase === "designing" ? "Designing Tasks" : "Printing Tasks";
  const goTasks   = () => navigate("/work/tasks");
  const goActive  = () => navigate("/work/tasks?filter=active");
  const goBlocked = () => navigate("/work/tasks?filter=blocked");
  const goOverdue = () => navigate("/work/tasks?filter=overdue");
  const goDone    = () => navigate("/work/tasks?filter=done");

  /** tasks belonging to current phase */
  const mine = useMemo(() => all.filter((t) => t.type === phase), [all, phase]);

  /** Next due (earliest upcoming/overdue not done/cancelled) */
  const nextDue = useMemo(() => {
    const upcoming = mine
      .filter((t) => t.dueDate && !["done","cancelled"].includes(t.status))
      .sort((a,b) => new Date(a.dueDate) - new Date(b.dueDate));
    return upcoming[0] || null;
  }, [mine]);

  /** Recent: 4 most recent of this phase */
  const recent = useMemo(() => {
    const sorted = [...mine].sort(
      (a,b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
    );
    return sorted.slice(0,4);
  }, [mine]);

  const openWithQuery = (q) =>
    navigate(`/work/tasks?q=${encodeURIComponent(q || "")}`);

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      {/* Header card */}
      <div className="card bg-white border shadow-sm">
        <div className="card-body">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-2xl font-semibold text-gray-800">{heading}</h2>
              <p className="text-sm text-gray-500 mt-1">
                Quick overview and shortcuts to keep work moving.
              </p>
            </div>
            {/* navy only on this primary button */}
            <button
              className="btn"
              style={{ background: "#0B2A6B", color: "#fff", border: "none" }}
              onClick={goActive}
            >
              View my tasks
            </button>
          </div>

          {/* shortcuts strip (distinct from quick actions) */}
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-sm bg-white text-gray-700 border hover:bg-gray-50" onClick={goActive}>
              Active
            </button>
            <button className="btn btn-sm bg-white text-gray-700 border hover:bg-gray-50" onClick={goBlocked}>
              Blocked
            </button>
            <button
              className="btn btn-sm bg-white border hover:bg-gray-50"
              style={{ color: "#B91C1C", borderColor: "#FECACA" }} // subtle red text
              onClick={goOverdue}
            >
              Overdue
            </button>
            <button className="btn btn-sm bg-white text-gray-700 border hover:bg-gray-50" onClick={goDone}>
              Done
            </button>
          </div>
        </div>
      </div>

      {/* KPI tiles */}
      <div className="grid md:grid-cols-4 gap-4 mt-4">
        <StatCard title="Active"    value={counts.active}  hint="in progress or queued" onClick={goActive} />
        <StatCard title="Due today" value={counts.today}   hint="due by end of day"     onClick={goActive} />
        <StatCard title="Blocked"   value={counts.blocked} hint="need attention"        onClick={goBlocked} />
        <StatCard title="Overdue"   value={counts.overdue} hint="past due date"         onClick={goOverdue} tone="danger" />
      </div>

      {/* Bottom row: Recent (left) + Quick actions + Next due (right) */}
      <div className="grid md:grid-cols-2 gap-4 mt-4">
        {/* Recent tasks */}
        <div className="card bg-white border shadow-sm">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-800">Recent tasks</h3>
              <button className="btn btn-sm bg-white text-gray-700 border hover:bg-gray-50" onClick={goActive}>
                Open list
              </button>
            </div>

            {recent.length === 0 ? (
              <div className="text-gray-500 text-sm mt-2">No recent activity.</div>
            ) : (
              <div className="mt-3 space-y-2">
                {recent.map((t) => {
                  const isOverdue =
                    t.dueDate && new Date(t.dueDate) < new Date() && !["done","cancelled"].includes(t.status);
                  return (
                    <div key={t._id} className="flex items-center justify-between">
                      <div className="min-w-0">
                        <div className="font-semibold text-gray-800 truncate">{t.title || "Task"}</div>
                        <div className="text-xs text-gray-500">
                          {t.type} • {t.status}
                          {t.dueDate ? ` • due ${new Date(t.dueDate).toLocaleDateString()}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Chip kind={isOverdue ? "red" : "gray"}>
                          {isOverdue ? "overdue" : t.priority || "normal"}
                        </Chip>
                        <button
                          className="btn btn-sm bg-white text-gray-700 border hover:bg-gray-50"
                          onClick={() => openWithQuery(t.title)}
                        >
                          Open
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Quick actions + Next due */}
        <div className="card bg-white border shadow-sm">
          <div className="card-body">
            <h3 className="font-semibold text-gray-800">Quick actions</h3>

            <div className="grid grid-cols-2 gap-2 mt-3">
              {/* primary */}
              <button
                className="btn"
                style={{ background: "#0B2A6B", color: "#fff", border: "none" }}
                onClick={goActive}
              >
                Start working
              </button>

              {/* distinct, useful actions */}
              <button className="btn bg-white text-gray-700 border hover:bg-gray-50" onClick={goBlocked}>
                Open blocked
              </button>
              <button
                className="btn bg-white border hover:bg-gray-50"
                style={{ color: "#B91C1C", borderColor: "#FECACA" }}
                onClick={goOverdue}
              >
                Open overdue
              </button>
              <button className="btn bg-white text-gray-700 border hover:bg-gray-50" onClick={goDone}>
                Open done
              </button>
            </div>

            {/* next due mini panel */}
            <div className="mt-4 p-3 border rounded-xl bg-gray-50">
              <div className="text-sm font-semibold text-gray-700">Next due</div>
              {nextDue ? (
                <div className="mt-1 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-gray-800 truncate">{nextDue.title || "Task"}</div>
                    <div className="text-xs text-gray-500">
                      due {new Date(nextDue.dueDate).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    className="btn btn-sm bg-white text-gray-700 border hover:bg-gray-100"
                    onClick={() => openWithQuery(nextDue.title)}
                  >
                    Open
                  </button>
                </div>
              ) : (
                <div className="text-xs text-gray-500 mt-1">No upcoming due tasks.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
