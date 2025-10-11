// frontend/src/pages/dashboards/WorkerDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { listMyTasks, getCurrentUser } from "../../services/api";

/** Small stat tile */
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
  const [all, setAll] = useState([]);

  // derived counts for the visible phase
  const mine = useMemo(() => all.filter((t) => t.type === phase), [all, phase]);
  const counts = useMemo(() => {
    return {
      assigned: mine.filter((t) => t.status === "assigned").length,
      inProgress: mine.filter((t) => t.status === "in_progress").length,
      done: mine.filter((t) => t.status === "done").length,
    };
  }, [mine]);

  useEffect(() => {
    (async () => {
      const list = await listMyTasks();
      const hasDesign = list.some((t) => t.type === "designing");
      const hasPrint = list.some((t) => t.type === "printing");
      const inferred = hasDesign && !hasPrint ? "designing" : hasPrint ? "printing" : "designing";
      setPhase(inferred);
      setAll(list);
    })();
  }, []);

  const heading = phase === "designing" ? "Designing Tasks" : "Printing Tasks";

  // navigation helpers (aligned with your MyTasks filters)
  const goAssigned = () => navigate("/work/tasks?filter=assigned");
  const goInProgress = () => navigate("/work/tasks?filter=in_progress");
  const goDone = () => navigate("/work/tasks?filter=done");

  /** Next due (earliest upcoming/overdue not done/cancelled) */
  const nextDue = useMemo(() => {
    const upcoming = mine
      .filter((t) => t.dueDate && !["done", "cancelled"].includes(t.status))
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    return upcoming[0] || null;
  }, [mine]);

  /** Recent: 4 most recent of this phase */
  const recent = useMemo(() => {
    const sorted = [...mine].sort(
      (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
    );
    return sorted.slice(0, 4);
  }, [mine]);

  const openWithQuery = (q) => navigate(`/work/tasks?q=${encodeURIComponent(q || "")}`);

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
            <button
              className="btn"
              style={{ background: "#0B2A6B", color: "#fff", border: "none" }}
              onClick={goAssigned}
            >
              View my tasks
            </button>
          </div>

          {/* Removed the old Active/Blocked/Overdue tab strip as requested */}
        </div>
      </div>

      {/* KPI tiles (Newly Arrived, In progress, Done) */}
      <div className="grid md:grid-cols-3 gap-4 mt-4">
        <StatCard
          title="Newly Arrived"
          value={counts.assigned}
          hint="tasks assigned to you"
          onClick={goAssigned}
        />
        <StatCard
          title="In progress"
          value={counts.inProgress}
          hint="currently being worked on"
          onClick={goInProgress}
        />
        <StatCard
          title="Done"
          value={counts.done}
          hint="completed tasks"
          onClick={goDone}
        />
      </div>

      {/* Bottom row: Recent (left) + Quick actions + Next due (right) */}
      <div className="grid md:grid-cols-2 gap-4 mt-4">
        {/* Recent tasks */}
        <div className="card bg-white border shadow-sm">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-800">Recent tasks</h3>
              <button className="btn btn-sm bg-white text-gray-700 border hover:bg-gray-50" onClick={goAssigned}>
                Open list
              </button>
            </div>

            {recent.length === 0 ? (
              <div className="text-gray-500 text-sm mt-2">No recent activity.</div>
            ) : (
              <div className="mt-3 space-y-2">
                {recent.map((t) => {
                  const isOverdue =
                    t.dueDate && new Date(t.dueDate) < new Date() && !["done", "cancelled"].includes(t.status);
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
                onClick={goAssigned}
              >
                Start working
              </button>

              {/* keep Open done; add Usage button; remove others */}
              <button className="btn bg-white text-gray-700 border hover:bg-gray-50" onClick={goDone}>
                Open done
              </button>
              <button className="btn bg-white text-gray-700 border hover:bg-gray-50" onClick={goDone}>
                Usage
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
