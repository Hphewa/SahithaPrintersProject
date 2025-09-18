import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  API_BASE,
  listOrdersOwner,
  listTasksByOrder,
  updateTask,
  deleteTask,
  getQuotation,
  fetchProduct,
  markOrderReady,
  getDeliveryByOrder,
} from "../../services/api";
import AssignTaskModal from "./AssignTaskModal";
import AssignDeliveryModal from "./AssignDeliveryModal";
// 🔔 bell for realtime notifications
import NotificationBell from "../../components/notifications/NotificationBell";

/* ------------------ helpers / constants ------------------ */
const STATUSES = ["assigned", "in_progress", "blocked", "done", "cancelled"];

function fmtDate(d) {
  if (!d) return "-";
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? "-" : dt.toLocaleDateString();
}
function bothProdTasksDone(tasks = []) {
  const d = tasks.find((t) => t.type === "designing");
  const p = tasks.find((t) => t.type === "printing");
  return !!(d && p && d.status === "done" && p.status === "done");
}
function startOfToday() { const d = new Date(); d.setHours(0,0,0,0); return d; }
function daysLeft(due) {
  if (!due) return null;
  const x = new Date(due); x.setHours(0,0,0,0);
  if (Number.isNaN(x.getTime())) return null;
  return Math.round((x - startOfToday()) / (1000 * 60 * 60 * 24));
}
function taskRowClass(t) {
  if ((t.status || "") === "done") return "bg-green-50 border-green-300";
  const dl = daysLeft(t.dueDate);
  if (dl == null) return "";
  if (dl < 0) return "bg-red-50 border-red-300";
  if (dl <= 1) return "bg-orange-50 border-orange-300";
  return "";
}
function pickNeedDate(o) {
  return (
    o?.needDate ||
    o?.need_date ||
    o?.quotationId?.needDate ||
    o?.quotationId?.need_date ||
    o?.quotation?.needDate ||
    o?.quotation?.need_date ||
    null
  );
}
function pickProductName(o) {
  return (
    o?.product?.name ||
    o?.productName ||
    o?.productId?.name ||
    o?.productId?.productName ||
    o?.quotationId?.productId?.productName ||
    o?.quotation?.productId?.productName ||
    o?.quotationId?.product?.name ||
    o?.quotationId?.productName ||
    o?.quotationId?.productId?.name ||
    o?.quotation?.product?.name ||
    o?.quotation?.productName ||
    o?.quotation?.productId?.name ||
    null
  );
}

/** Delivery button rule: enable only when order is completed + mode is 'delivery' */
function isDeliveryAllowed(o) {
  const status = String(o?.status || "").toLowerCase();
  const mode = String(o?.deliveryMode || o?.delivery_mode || "").toLowerCase();
  return status === "completed" && mode === "delivery";
}

/* ------------------ Drawer ------------------ */
function TasksDrawer({ open, onClose, order, refreshOrders }) {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [allDone, setAllDone] = useState(false);
  const [banner, setBanner] = useState("");
  const prevStatusRef = useRef({});

  function notify(t, b) {
    try {
      if ("Notification" in window) {
        if (Notification.permission === "granted") {
          new Notification(t, { body: b });
        } else if (Notification.permission !== "denied") {
          Notification.requestPermission().then((p) => {
            if (p === "granted") new Notification(t, { body: b });
          });
        }
      }
    } catch {}
    setBanner(`${t}: ${b}`);
    setTimeout(() => setBanner(""), 4000);
  }
  function diffAndNotify(oldMap, items) {
    const next = {};
    for (const t of items) {
      next[t._id] = t.status;
      const prev = oldMap[t._id];
      if (prev && prev !== t.status) notify("Task status changed", `${t.title} → ${t.status}`);
    }
    return next;
  }

  const load = async (withNotify = false) => {
    if (!order?._id) return;
    setBusy(true);
    setErr("");
    try {
      const items = await listTasksByOrder(order._id);
      setRows(items || []);
      setAllDone(bothProdTasksDone(items || []));
      if (withNotify) {
        prevStatusRef.current = diffAndNotify(prevStatusRef.current || {}, items || []);
      } else {
        const base = {};
        (items || []).forEach((t) => { base[t._id] = t.status; });
        prevStatusRef.current = base;
      }
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { if (open) load(false); }, [open, order?._id]); // eslint-disable-line
  useEffect(() => {
    if (!open || !order?._id) return;
    const id = setInterval(() => load(true), 10000);
    return () => clearInterval(id);
  }, [open, order?._id]);

  const changeStatus = async (t, status) => {
    try {
      await updateTask(t._id, { status });
      await load(true);
      await refreshOrders?.();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };
  const onRemove = async (t) => {
    if (!window.confirm("Delete this task?")) return;
    try {
      await deleteTask(t._id);
      await load(true);
      await refreshOrders?.();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };
  const onMarkReady = async () => {
    try {
      await markOrderReady(order._id);
      await refreshOrders?.();
      onClose();
      alert("Order marked as READY.");
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };

  if (!open) return null;
  const allowMarkReady = allDone && (order?.status !== "ready");

  return (
    <div className="fixed inset-0 z-40 bg-black/30">
      <div className="absolute right-0 top-0 h-full w-full max-w-3xl bg-base-100 shadow-xl p-6 overflow-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold">Tasks – {order?.orderNo}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        {banner && <div className="alert alert-info mb-3">{banner}</div>}
        {err && <div className="alert alert-error mb-3">{err}</div>}

        {allowMarkReady && (
          <div className="mb-3">
            <button className="btn btn-primary" onClick={onMarkReady}>Mark Order as READY</button>
          </div>
        )}

        {busy && <div>Loading…</div>}
        {!busy && rows.length === 0 && <div>No tasks yet.</div>}

        <div className="space-y-3">
          {rows.map((t) => {
            const avatar = t?.assignedTo?.profile_image_path
              ? `${API_BASE}${t.assignedTo.profile_image_path}` : "";
            const rowCls = taskRowClass(t);
            return (
              <div key={t._id} className={`card border ${rowCls || "bg-base-200"}`}>
                <div className="card-body gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="avatar">
                        <div className="w-10 rounded-full">
                          {avatar ? <img src={avatar} alt="" /> : <div className="bg-base-300 w-full h-full" />}
                        </div>
                      </div>
                      <div>
                        <div className="font-medium">{t.title}</div>
                        <div className="text-xs opacity-70">
                          {t.type} • {t.priority} • due {fmtDate(t.dueDate)}
                        </div>
                        <div className="text-xs">
                          {t.assignedTo?.name} ({t.assignedTo?.worker_role})
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        className="select select-bordered select-sm"
                        defaultValue={t.status}
                        onChange={(e) => changeStatus(t, e.target.value)}
                      >
                        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <button className="btn btn-sm btn-ghost" onClick={() => onRemove(t)}>Delete</button>
                    </div>
                  </div>

                  {t.description && <div className="text-sm">{t.description}</div>}
                  {t.remarks && <div className="text-xs opacity-70">Note: {t.remarks}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ------------------ Pill helpers for the table ------------------ */
function niceTypeLabel(t) {
  if (t === "designing") return "Designer";
  if (t === "printing") return "Worker";
  return t;
}
function typeIcon(t) {
  if (t === "designing") return "🎨";
  if (t === "printing") return "🖨️";
  return "🧩";
}
function statusLook(status) {
  const s = String(status || "").toLowerCase();
  if (s === "done")        return { cls: "bg-green-100 text-green-800 ring-1 ring-green-200", label: "Done" };
  if (s === "in_progress") return { cls: "bg-amber-100 text-amber-800 ring-1 ring-amber-200", label: "In progress" };
  if (s === "assigned")    return { cls: "bg-amber-100 text-amber-800 ring-1 ring-amber-200", label: "Assigned" };
  if (s === "blocked")     return { cls: "bg-rose-100 text-rose-800 ring-1 ring-rose-200", label: "Blocked" };
  if (s === "cancelled")   return { cls: "bg-gray-200 text-gray-700 ring-1 ring-gray-300", label: "Cancelled" };
  return { cls: "bg-slate-100 text-slate-700 ring-1 ring-slate-200", label: "Not assigned" };
}
function taskPill(type, status) {
  const role = niceTypeLabel(type);
  const { cls, label } = statusLook(status);
  return (
    <span
      className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap ${cls} shadow-sm`}
      title={`${role} — ${label}`}
    >
      <span className="leading-none">{typeIcon(type)}</span>
      <span>{role}</span>
      <span className="opacity-70">• {label}</span>
    </span>
  );
}

/* ------------------ Main page ------------------ */
export default function ConfirmOrders() {
  const navigate = useNavigate();

  // NEW: read & sync filter with URL ?filter=
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFilter = searchParams.get("filter") || "all";
  const [filter, setFilter] = useState(initialFilter);

  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [deliveryOrder, setDeliveryOrder] = useState(null);

  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerOrder, setDrawerOrder] = useState(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignOrder, setAssignOrder] = useState(null);
  const [assignPresetType, setAssignPresetType] = useState(undefined);

  const [needDates, setNeedDates] = useState({});
  const [productNames, setProductNames] = useState({});

  // Only designer/worker task states + green row
  const [taskSummaries, setTaskSummaries] = useState({});

  // Delivery records (to freeze "Assign Delivery")
  const [deliveryByOrder, setDeliveryByOrder] = useState({}); // { orderId: delivery or null }

  // ✅ memoized load to satisfy ESLint + avoid stale closures
  const load = useCallback(async () => {
    setBusy(true);
    setErr("");
    try {
      let statusParam = "";
      if (filter === "confirmed") statusParam = "confirmed";
      if (filter === "ready") statusParam = "ready";
      if (filter === "submitted") statusParam = "submitted";
      if (filter === "completed") statusParam = "completed";

      const data = await listOrdersOwner({ status: statusParam });

      const filtered =
        filter === "in-progress"
          ? data.filter((o) => ["designing", "printing"].includes((o.status || "").toLowerCase()))
          : filter === "submitted+confirmed"
          ? data.filter((o) => ["submitted", "confirmed"].includes((o.status || "").toLowerCase()))
          : filter === "submitted"
          ? data.filter((o) => (o.status || "").toLowerCase() === "submitted")
          : filter === "confirmed"
          ? data.filter((o) => (o.status || "").toLowerCase() === "confirmed")
          : filter === "ready"
          ? data.filter((o) => (o.status || "").toLowerCase() === "ready")
          : filter === "completed"
          ? data.filter((o) => (o.status || "").toLowerCase() === "completed")
          : data;

      setRows(filtered);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  // Hydrate needDate & productName
  useEffect(() => {
    if (!rows?.length) return;
    (async () => {
      const ndUpdates = {};
      const pnUpdates = {};

      await Promise.all(
        rows.map(async (o) => {
          const hasNd = pickNeedDate(o) || needDates[o._id];
          const hasPn = pickProductName(o) || productNames[o._id];

          if (!hasNd) {
            const qid =
              (typeof o?.quotationId === "string" && o.quotationId) ||
              o?.quotationId?._id ||
              o?.quotation?._id ||
              null;
            if (qid) {
              try {
                const q = await getQuotation(qid);
                const nd = q?.needDate || q?.need_date || null;
                if (nd) ndUpdates[o._id] = nd;
              } catch {}
            }
          }

          if (!hasPn) {
            const orderPid =
              (typeof o?.productId === "string" && o.productId) || o?.productId?._id || null;
            if (orderPid) {
              try {
                const prod = await fetchProduct(orderPid);
                const name = prod?.product?.name || prod?.name || null;
                if (name) pnUpdates[o._id] = name;
              } catch {}
            } else {
              const qid =
                (typeof o?.quotationId === "string" && o.quotationId) ||
                o?.quotationId?._id ||
                o?.quotation?._id ||
                null;
              if (qid) {
                try {
                  const q = await getQuotation(qid);
                  let name = q?.product?.name || q?.productName || q?.productId?.name || null;
                  if (!name) {
                    const pid =
                      (typeof q?.productId === "string" && q.productId) ||
                      q?.productId?._id ||
                      q?.product?._id ||
                      null;
                    if (pid) {
                      try {
                        const prod = await fetchProduct(pid);
                        name = prod?.product?.name || prod?.name || null;
                      } catch {}
                    }
                  }
                  if (name) pnUpdates[o._id] = name;
                } catch {}
              }
            }
          }
        })
      );

      if (Object.keys(ndUpdates).length) setNeedDates((p) => ({ ...p, ...ndUpdates }));
      if (Object.keys(pnUpdates).length) setProductNames((p) => ({ ...p, ...pnUpdates }));
    })();
  }, [rows]); // eslint-disable-line

  // Per-order tasks (designer/worker only) for badges + green row
  useEffect(() => {
    if (!rows?.length) { setTaskSummaries({}); return; }
    (async () => {
      const entries = await Promise.all(
        rows.map(async (o) => {
          try {
            const list = await listTasksByOrder(o._id);
            const byType = {};
            (list || []).forEach((t) => {
              if (t.type === "designing" || t.type === "printing") byType[t.type] = t.status;
            });
            const prod = (list || []).filter((t) => t.type === "designing" || t.type === "printing");
            const prodAllDone = prod.length > 0 && prod.every((t) => t.status === "done");
            return [o._id, { list: list || [], byType, prodAllDone }];
          } catch {
            return [o._id, { list: [], byType: {}, prodAllDone: false }];
          }
        })
      );
      const map = {};
      entries.forEach(([k, v]) => { map[k] = v; });
      setTaskSummaries(map);
    })();
  }, [rows]);

  // Delivery records (to freeze the button)
  useEffect(() => {
    if (!rows?.length) { setDeliveryByOrder({}); return; }
    (async () => {
      const pairs = await Promise.all(
        rows.map(async (o) => {
          try { const d = await getDeliveryByOrder(o._id); return [o._id, d]; }
          catch { return [o._id, null]; }
        })
      );
      const m = {};
      pairs.forEach(([k, v]) => { m[k] = v; });
      setDeliveryByOrder(m);
    })();
  }, [rows]);

  const openTasks = (o) => { setFilter("all"); setDrawerOrder(o); setDrawerOpen(true); };
  const openAssign = (o, presetType) => { setAssignOrder(o); setAssignPresetType(presetType); setAssignOpen(true); };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">Confirm Orders</h2>

        <div className="flex items-center gap-3">
          {/* 🔔 Notification bell (task-only filter) */}
          <NotificationBell
            filter={(n) =>
              n &&
              (
                n.type === "task.created" ||
                n.type === "task.status.changed" ||
                n.type === "task.assigned" ||
                n.type === "task.unassigned"
              )
            }
          />

          {/* existing filter select + refresh button */}
          <select
            className="select select-bordered"
            value={filter}
            onChange={(e) => {
              const v = e.target.value;
              setFilter(v);
              if (v) searchParams.set("filter", v); else searchParams.delete("filter");
              setSearchParams(searchParams, { replace: true });
            }}
          >
            <option value="all">all</option>
            <option value="submitted+confirmed">submitted + confirmed</option>
            <option value="submitted">submitted only</option>
            <option value="confirmed">confirmed only</option>
            <option value="in-progress">in-progress</option>
            <option value="ready">ready for pickup/delivery</option>
            <option value="completed">completed (handover/delivery stage)</option>
          </select>
          <button className="btn" onClick={load}>Refresh</button>
        </div>
      </div>

      {err && <div className="alert alert-error mb-3">{err}</div>}
      {busy && <div>Loading…</div>}
      {!busy && rows.length === 0 && <div>No orders found.</div>}

      {!busy && rows.length > 0 && (
        <div>
          <table className="table w-full">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Product</th>
                <th>Need date</th>
                <th>Status</th>
                <th>Task status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => {
                const nd = pickNeedDate(o) || needDates[o._id] || null;
                const pn = pickProductName(o) || productNames[o._id] || "-";
                const isSubmitted = (o.status || "").toLowerCase() === "submitted";

                // show delivery section only once order is completed
                const isCompleted = (o.status || "").toLowerCase() === "completed";
                const canAssignDelivery = isDeliveryAllowed(o);

                const ts = taskSummaries[o._id] || { byType: {}, prodAllDone: false };
                const trClass = ts.prodAllDone ? "bg-green-50" : "";

                const delivery = deliveryByOrder[o._id] || null;
                const deliveryAssigned = !!delivery && delivery.status !== "cancelled";

                return (
                  <tr key={o._id} className={trClass}>
                    <td className="font-mono">{o.orderNo}</td>
                    <td>
                      {o.customerId?.first_name || o.customerId?.name}{" "}
                      {o.customerId?.last_name || ""}
                    </td>
                    <td className="max-w-xs truncate">{pn}</td>
                    <td>{fmtDate(nd)}</td>
                    <td><span className="badge">{o.status}</span></td>

                    <td>
                      <div className="flex flex-wrap gap-2">
                        {taskPill("designing", ts.byType.designing)}
                        {taskPill("printing", ts.byType.printing)}
                      </div>
                    </td>

                    <td className="flex flex-wrap gap-2">
                      <button
                        className="btn btn-sm"
                        onClick={() => openTasks(o)}
                        disabled={isSubmitted}
                      >
                        👁 View Tasks
                      </button>
                      <button
                        className="btn btn-sm"
                        onClick={() => { setFilter("all"); navigate(`/owner/orders/${o._id}`); }}
                      >
                        View details
                      </button>

                      {/* Assign Task: before delivery stage */}
                      {(o.status || "").toLowerCase() !== "ready" &&
                        (o.status || "").toLowerCase() !== "completed" && (
                        <button
                          className="btn btn-sm bg-blue-600 hover:bg-blue-700 text-white border-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
                          onClick={() => openAssign(o)}
                          disabled={isSubmitted}
                        >
                          Assign Task
                        </button>
                      )}

                      {/* Delivery: completed + delivery mode = 'delivery' */}
                      {isCompleted && (
                        deliveryAssigned ? (
                          <button
                            className="btn btn-sm bg-purple-300 text-white border-purple-300"
                            title="Delivery already assigned"
                            onClick={() => navigate("/owner/deliveries")}
                          >
                            Assigned Delivery
                          </button>
                        ) : (
                          <button
                            className="btn btn-sm bg-purple-600 hover:bg-purple-700 text-white border-purple-600 disabled:opacity-50 disabled:cursor-not-allowed"
                            onClick={() => { setDeliveryOrder(o); setDeliveryOpen(true); }}
                            disabled={!canAssignDelivery}
                            title={
                              canAssignDelivery
                                ? ""
                                : "Enable when order is Completed and delivery mode is 'Delivery'."
                            }
                          >
                            Assign Delivery
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <TasksDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        order={drawerOrder}
        refreshOrders={load}
      />

      <AssignTaskModal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        order={assignOrder}
        onCreated={load}
        needDate={
          assignOrder
            ? (pickNeedDate(assignOrder) || needDates[assignOrder?._id] || null)
            : null
        }
        presetType={assignPresetType}
      />

      <AssignDeliveryModal
        open={deliveryOpen}
        onClose={() => setDeliveryOpen(false)}
        order={deliveryOrder}
        needDate={
          deliveryOrder
            ? (pickNeedDate(deliveryOrder) || needDates[deliveryOrder?._id] || null)
            : null
        }
        onCreated={() => navigate("/owner/deliveries")}
      />
    </div>
  );
}
