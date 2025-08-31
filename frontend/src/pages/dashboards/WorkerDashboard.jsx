// frontend/src/pages/dashboards/WorkerDashboard.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { listMyTasks, getCurrentUser } from "../../services/api";

function StatCard({ title, value, hint="", onClick }) {
  return (
    <div className="card bg-base-100 border hover:shadow-md transition cursor-pointer" onClick={onClick}>
      <div className="card-body">
        <div className="text-sm opacity-70">{title}</div>
        <div className="text-3xl font-semibold">{value}</div>
        {hint && <div className="text-xs opacity-60">{hint}</div>}
      </div>
    </div>
  );
}

export default function WorkerDashboard() {
  const navigate = useNavigate();               // <— use the hook
  const user = getCurrentUser();
  const role = user?.worker_role || "worker";
  const [counts, setCounts] = useState({ active: 0, today: 0, blocked: 0 });

  useEffect(() => {
    (async () => {
      const type = role === "designer" ? "designing" : "printing";
      const list = await listMyTasks({ type });
      const todayStr = new Date().toDateString();
      setCounts({
        active: list.filter(t => !["done","cancelled"].includes(t.status)).length,
        blocked: list.filter(t => t.status === "blocked").length,
        today:   list.filter(t => (new Date(t.dueDate).toDateString() === todayStr)).length,
      });
    })();
  }, [role]);

  const goTasks = () => navigate("/work/tasks"); // <— consistent path

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h2 className="text-xl font-semibold mb-4">{role === "designer" ? "Designing Tasks" : "Printing Tasks"}</h2>
      <div className="grid md:grid-cols-3 gap-4">
        <StatCard title="Active"  value={counts.active}  hint="tasks in progress or queued" onClick={goTasks} />
        <StatCard title="Due today" value={counts.today} hint="due by end of day" onClick={goTasks} />
        <StatCard title="Blocked" value={counts.blocked} hint="need attention" onClick={() => navigate("/work/tasks?filter=blocked")} />
      </div>

      <div className="mt-6">
        <button className="btn btn-primary" onClick={goTasks}>
          View my tasks
        </button>
      </div>
    </div>
  );
}
