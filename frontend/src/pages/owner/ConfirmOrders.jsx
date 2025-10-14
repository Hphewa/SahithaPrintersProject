import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  API_BASE,
  listOrdersOwner,
  listTasksByOrder,
  // updateTask, // 🔒 owners cannot change task status here
  deleteTask,
  getQuotation,
  fetchProduct,
  markOrderReady,
  getDeliveryByOrder,
} from "../../services/api";
import AssignTaskModal from "./AssignTaskModal";
import AssignDeliveryModal from "./AssignDeliveryModal";
import NotificationBell from "../../components/notifications/NotificationBell";

/* ---------- Palette ---------- */
const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";
const GREEN = "#16A34A";
const AMBER = "#D97706";
const INDIGO = "#3730A3";
const BLUE = "#1D4ED8";
const ORANGE_DK = "#9A3412";
const CYAN_DK = "#0E7490";
const GRAY = "#6B7280";
const RED = "#DC2626";

/* ---------- Helpers ---------- */
const STRIP_ORDER = ["assigned", "in_progress", "done"];
const todayStart = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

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
function isDeliveryAllowed(o) {
  const status = String(o?.status || "").toLowerCase();
  const mode = String(o?.deliveryMode || o?.delivery_mode || "").toLowerCase();
  return status === "completed" && mode === "delivery";
}

/* ---------- Concurrency-limited mapper ---------- */
async function pMap(items, mapper, { concurrency = 6 } = {}) {
  const out = new Array(items.length);
  let i = 0;
  const workers = Array(Math.min(concurrency, items.length))
    .fill(0)
    .map(async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await mapper(items[idx], idx);
      }
    });
  await Promise.all(workers);
  return out;
}

/* ---------- Drawer (Tasks) ---------- */
function TasksDrawer({ open, onClose, order, refreshOrders }) {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [allDone, setAllDone] = useState(false);
  const [banner, setBanner] = useState("");
  const prevStatusRef = useRef({});

  // NEW: local state to control Ready button enable/disable & in-flight state
  const [readyDisabled, setReadyDisabled] = useState(false);
  const [markingReady, setMarkingReady] = useState(false);

  const notify = (t, b) => {
    try {
      if ("Notification" in window) {
        if (Notification.permission === "granted")
          new Notification(t, { body: b });
        else if (Notification.permission !== "denied") {
          Notification.requestPermission().then(
            (p) => p === "granted" && new Notification(t, { body: b })
          );
        }
      }
    } catch {}
    setBanner(`${t}: ${b}`);
    setTimeout(() => setBanner(""), 3500);
  };

  const diffAndNotify = (oldMap, items) => {
    const next = {};
    for (const t of items) {
      next[t._id] = t.status;
      const prev = oldMap[t._id];
      if (prev && prev !== t.status)
        notify("Task status changed", `${t.title} → ${t.status}`);
    }
    return next;
  };

  const load = async (withNotify = false) => {
    if (!order?._id) return;
    setBusy(true);
    setErr("");
    try {
      const items = await listTasksByOrder(order._id);
      setRows(items || []);
      setAllDone(bothProdTasksDone(items || []));
      if (withNotify)
        prevStatusRef.current = diffAndNotify(
          prevStatusRef.current || {},
          items || []
        );
      else {
        const m = {};
        (items || []).forEach((t) => (m[t._id] = t.status));
        prevStatusRef.current = m;
      }
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (open) load(false);
  }, [open, order?._id]); // eslint-disable-line
  useEffect(() => {
    if (!open || !order?._id) return;
    const id = setInterval(() => load(true), 10000);
    return () => clearInterval(id);
  }, [open, order?._id]);

  // NEW: whenever drawer opens / switches order, reset the local disable flags
  useEffect(() => {
    if (open) {
      setReadyDisabled(false);
      setMarkingReady(false);
    }
  }, [open, order?._id]);

  const onRemove = async (t) => {
    if (t.status === "done") return; // cannot delete completed tasks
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
    // NEW: confirm popup before marking ready
    const ok = window.confirm("Are you sure you want to mark this order as READY?");
    if (!ok) return; // user cancelled → do nothing and keep button enabled

    try {
      setMarkingReady(true);
      await markOrderReady(order._id);
      // Disable the button after a successful mark-as-ready
      setReadyDisabled(true);
      await refreshOrders?.();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    } finally {
      setMarkingReady(false);
    }
  };

  if (!open) return null;
  const allowMarkReady = allDone && order?.status !== "ready";

  const statusLabel = (s) =>
    s === "in_progress" ? "In progress" : s === "assigned" ? "Assigned" : "Done";

  // DISPLAY-ONLY status strip (no clicks)
  const StatusStrip = ({ value }) => (
    <div
      className="inline-flex items-center rounded-lg border overflow-hidden select-none"
      style={{ borderColor: SOFT, pointerEvents: "none" }}
      aria-label={`Status ${statusLabel(value)}`}
    >
      {STRIP_ORDER.map((s, idx) => {
        const active = value === s;
        return (
          <span
            key={s}
            className="px-2.5 py-1.5 text-xs font-medium"
            style={{
              background: active ? NAVY : "white",
              color: active ? "white" : NAVY,
              borderLeft: idx ? `1px solid ${SOFT}` : "none",
              userSelect: "none",
            }}
          >
            {statusLabel(s)}
          </span>
        );
      })}
    </div>
  );

  return (
    <div className="fixed inset-0 z-40" style={{ background: "rgba(0,0,0,0.25)" }}>
      <div className="absolute right-0 top-0 h-full w-full max-w-3xl bg-white shadow-2xl p-6 overflow-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold" style={{ color: NAVY }}>
            Tasks – {order?.orderNo}
          </h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>

        {banner && (
          <div
            className="mb-3 rounded-lg px-3 py-2 text-sm"
            style={{ background: SOFT, color: NAVY }}
          >
            {banner}
          </div>
        )}
        {err && <div className="alert alert-error mb-3">{err}</div>}

        {allowMarkReady && (
          <div className="mb-3">
            <button
              className="btn text-white disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: NAVY, borderColor: NAVY }}
              onClick={onMarkReady}
              disabled={readyDisabled || markingReady}
            >
              Mark Order as READY
            </button>
          </div>
        )}

        {busy && <div>Loading…</div>}
        {!busy && rows.length === 0 && <div>No tasks yet.</div>}

        <div className="space-y-3">
          {rows.map((t) => {
            const avatar = t?.assignedTo?.profile_image_path
              ? `${API_BASE}${t.assignedTo.profile_image_path}`
              : "";
            const canDelete = t.status !== "done";

            return (
              <div
                key={t._id}
                className="rounded-xl border shadow-sm"
                style={{ background: "white", borderColor: SOFT }}
              >
                <div className="p-4 gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="avatar">
                        <div
                          className="w-10 rounded-full"
                          style={{ outline: `2px solid ${SOFT}` }}
                        >
                          {avatar ? (
                            <img src={avatar} alt="" />
                          ) : (
                            <div
                              style={{
                                background: SOFT,
                                width: "100%",
                                height: "100%",
                              }}
                            />
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="font-medium" style={{ color: NAVY }}>
                          {t.title}
                        </div>
                        <div className="text-xs opacity-70">
                          {t.type} • {t.priority} • due {fmtDate(t.dueDate)}
                        </div>
                        <div className="text-xs">
                          {t.assignedTo?.name} ({t.assignedTo?.worker_role})
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* 🔒 Display-only status */}
                      <StatusStrip value={t.status} />
                      <button
                        className="btn btn-sm btn-ghost disabled:opacity-50 disabled:cursor-not-allowed"
                        onClick={() => canDelete && onRemove(t)}
                        disabled={!canDelete}
                        title={
                          canDelete
                            ? "Delete task"
                            : "Completed tasks cannot be deleted"
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 text-xs" style={{ color: NAVY, opacity: 0.75 }}>
                    Status:&nbsp;
                    <span className="font-semibold">
                      {statusLabel(t.status)}
                    </span>
                  </div>

                  {t.description && <div className="text-sm mt-2">{t.description}</div>}
                  {t.remarks && (
                    <div className="text-xs opacity-70">Note: {t.remarks}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- Chips (task & order) ---------- */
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
function taskStatusStyle(s) {
  const k = String(s || "").toLowerCase();
  if (k === "done")
    return { bg: "#ECFDF5", text: GREEN, border: "#DCFCE7", label: "Done" };
  if (k === "in_progress")
    return { bg: "#FFFBEB", text: AMBER, border: "#FEF3C7", label: "In progress" };
  if (k === "assigned")
    return { bg: "#EEF2FF", text: INDIGO, border: "#E0E7FF", label: "Assigned" };
  if (k === "blocked")
    return { bg: "#FEF2F2", text: RED, border: "#FEE2E2", label: "Blocked" };
  if (k === "cancelled")
    return { bg: "#F3F4F6", text: GRAY, border: "#E5E7EB", label: "Cancelled" };
  return { bg: SOFT, text: NAVY, border: SOFT, label: "Not assigned" };
}
function taskPill(type, status) {
  const role = niceTypeLabel(type);
  const { bg, text, border, label } = taskStatusStyle(status);
  return (
    <span
      className="inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium shadow-sm shrink-0 whitespace-nowrap"
      style={{ background: bg, color: text, border: `1px solid ${border}` }}
      title={`${role} — ${label}`}
    >
      <span className="leading-none">{typeIcon(type)}</span>
      <span>{role}</span>
      <span className="opacity-70">• {label}</span>
    </span>
  );
}
function orderStatusPill(status) {
  const s = String(status || "").toLowerCase();
  const map = {
    submitted: { bg: "#E5F0FF", text: BLUE, border: "#D4E2FF", label: "submitted" },
    confirmed: { bg: "#EEF2FF", text: INDIGO, border: "#E0E7FF", label: "confirmed" },
    designing: { bg: "#FEF3C7", text: AMBER, border: "#FDE68A", label: "designing" },
    printing: { bg: "#FFF7ED", text: ORANGE_DK, border: "#FFEDD5", label: "printing" },
    ready: { bg: "#ECFEFF", text: CYAN_DK, border: "#CFFAFE", label: "ready" },
    completed: { bg: "#ECFDF5", text: GREEN, border: "#DCFCE7", label: "completed" },
    reassign: { bg: "#F3F4F6", text: GRAY, border: "#E5E7EB", label: "reassign" },
  };
  const sty = map[s] || { bg: SOFT, text: NAVY, border: SOFT, label: status || "-" };
  return (
    <span
      className="px-3 py-1 rounded-full text-xs font-medium"
      style={{ background: sty.bg, color: sty.text, border: `1px solid ${sty.border}` }}
    >
      {sty.label}
    </span>
  );
}

/* ---------- Main Page ---------- */
export default function ConfirmOrders() {
  const navigate = useNavigate();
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

  const [taskSummaries, setTaskSummaries] = useState({});
  const [deliveryByOrder, setDeliveryByOrder] = useState({});

  const [overdueIds, setOverdueIds] = useState([]);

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

      // ← NEW earlier: never show cancelled orders in this page
      const base = (data || []).filter(
        (o) => String(o.status || "").toLowerCase() !== "cancelled"
      );

      const filtered =
        filter === "in-progress"
          ? base.filter((o) =>
              ["designing", "printing"].includes((o.status || "").toLowerCase())
            )
          : filter === "submitted+confirmed"
          ? base.filter((o) =>
              ["submitted", "confirmed"].includes((o.status || "").toLowerCase())
            )
          : filter === "submitted"
          ? base.filter((o) => (o.status || "").toLowerCase() === "submitted")
          : filter === "confirmed"
          ? base.filter((o) => (o.status || "").toLowerCase() === "confirmed")
          : filter === "ready"
          ? base.filter((o) => (o.status || "").toLowerCase() === "ready")
          : filter === "completed"
          ? base.filter((o) => (o.status || "").toLowerCase() === "completed")
          : base;

      setRows(filtered);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  /* ---------- Fetch extras in parallel with caching (faster) ---------- */
  useEffect(() => {
    if (!rows?.length) return;

    const qCache = new Map();
    const pCache = new Map();

    (async () => {
      const ndUpdates = {};
      const pnUpdates = {};

      await pMap(
        rows,
        async (o) => {
          // need date
          if (!pickNeedDate(o) && !needDates[o._id]) {
            const qid =
              (typeof o?.quotationId === "string" && o.quotationId) ||
              o?.quotationId?._id ||
              o?.quotation?._id ||
              null;
            if (qid) {
              try {
                const q = qCache.get(qid) || (await getQuotation(qid));
                qCache.set(qid, q);
                const nd = q?.needDate || q?.need_date || null;
                if (nd) ndUpdates[o._id] = nd;
              } catch {}
            }
          }
          // product name
          if (!pickProductName(o) && !productNames[o._id]) {
            const orderPid =
              (typeof o?.productId === "string" && o.productId) ||
              o?.productId?._id ||
              null;
            if (orderPid) {
              try {
                const prod = pCache.get(orderPid) || (await fetchProduct(orderPid));
                pCache.set(orderPid, prod);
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
                  const q = qCache.get(qid) || (await getQuotation(qid));
                  qCache.set(qid, q);
                  let name =
                    q?.product?.name ||
                    q?.productName ||
                    q?.productId?.name ||
                    null;
                  if (!name) {
                    const pid =
                      (typeof q?.productId === "string" && q.productId) ||
                      q?.productId?._id ||
                      q?.product?._id ||
                      null;
                    if (pid) {
                      const prod = pCache.get(pid) || (await fetchProduct(pid));
                      pCache.set(pid, prod);
                      name = prod?.product?.name || prod?.name || null;
                    }
                  }
                  if (name) pnUpdates[o._id] = name;
                } catch {}
              }
            }
          }
        },
        { concurrency: 8 }
      );

      if (Object.keys(ndUpdates).length)
        setNeedDates((p) => ({ ...p, ...ndUpdates }));
      if (Object.keys(pnUpdates).length)
        setProductNames((p) => ({ ...p, ...pnUpdates }));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  /* ---------- Task summaries (parallel) ---------- */
  useEffect(() => {
    if (!rows?.length) {
      setTaskSummaries({});
      return;
    }
    (async () => {
      const pairs = await pMap(
        rows,
        async (o) => {
          try {
            const list = await listTasksByOrder(o._id);
            const byType = {};
            (list || []).forEach((t) => {
              if (t.type === "designing" || t.type === "printing")
                byType[t.type] = t.status;
            });
            const prod = (list || []).filter(
              (t) => t.type === "designing" || t.type === "printing"
            );
            const prodAllDone =
              prod.length > 0 && prod.every((t) => t.status === "done");
            return [o._id, { list: list || [], byType, prodAllDone }];
          } catch {
            return [o._id, { list: [], byType: {}, prodAllDone: false }];
          }
        },
        { concurrency: 8 }
      );
      const m = {};
      pairs.forEach(([k, v]) => (m[k] = v));
      setTaskSummaries(m);
    })();
  }, [rows]);

  /* ---------- Delivery records (parallel) ---------- */
  useEffect(() => {
    if (!rows?.length) {
      setDeliveryByOrder({});
      return;
    }
    (async () => {
      const pairs = await pMap(
        rows,
        async (o) => {
          try {
            const d = await getDeliveryByOrder(o._id);
            return [o._id, d];
          } catch {
            return [o._id, null];
          }
        },
        { concurrency: 8 }
      );
      const m = {};
      pairs.forEach(([k, v]) => (m[k] = v));
      setDeliveryByOrder(m);
    })();
  }, [rows]);

  /* ---------- Overdue calc + banner ---------- */
  const overdueIdsMemo = useMemo(() => {
    const ids = [];
    const t0 = todayStart().getTime();
    for (const o of rows) {
      const nd = pickNeedDate(o) || needDates[o._id];
      const status = String(o?.status || "").toLowerCase();
      if (!nd) continue;
      const ndt = new Date(nd);
      if (ndt.getTime() < t0 && !["completed", "ready"].includes(status))
        ids.push(o._id);
    }
    return ids;
  }, [rows, needDates]);
  useEffect(() => setOverdueIds(overdueIdsMemo), [overdueIdsMemo]);
  const overdueCount = overdueIds.length;

  const openTasks = (o) => {
    setFilter("all");
    setDrawerOrder(o);
    setDrawerOpen(true);
  };
  const openAssign = (o, presetType) => {
    setAssignOrder(o);
    setAssignPresetType(presetType);
    setAssignOpen(true);
  };

  /* Styles for action buttons */
  const btnFilledNavy = { background: NAVY, borderColor: NAVY, color: "white" };
  const btnOutlinedNavy = { background: "white", borderColor: NAVY, color: NAVY };

  return (
    <div className="min-h-screen" style={{ background: SOFT }}>
      {/* Top bar */}
      <div
        className="sticky top-0 z-10 backdrop-blur bg-white/80"
        style={{ borderBottom: `1px solid ${SOFT}` }}
      >
        <div className="max-w-6xl mx_auto px-4 py-4 flex items-center justify-between">
          <h2 className="text-lg md:text-xl font-semibold" style={{ color: NAVY }}>
            Confirm Orders
          </h2>

          <div className="flex items-center gap-3">
            <NotificationBell
              filter={(n) =>
                n &&
                (n.type === "task.created" ||
                  n.type === "task.status.changed" ||
                  n.type === "task.assigned" ||
                  n.type === "task.unassigned")
              }
            />
            <select
              className="select select-bordered"
              value={filter}
              onChange={(e) => {
                const v = e.target.value;
                setFilter(v);
                if (v) searchParams.set("filter", v);
                else searchParams.delete("filter");
                setSearchParams(searchParams, { replace: true });
              }}
              style={{ borderColor: NAVY, color: NAVY, background: "white" }}
            >
              <option value="all">all</option>
              <option value="submitted+confirmed">submitted + confirmed</option>
              <option value="submitted">submitted only</option>
              <option value="confirmed">confirmed only</option>
              <option value="in-progress">in-progress</option>
              <option value="ready">ready for pickup/delivery</option>
              <option value="completed">completed (handover/delivery stage)</option>
            </select>
            <button className="btn text-white" style={btnFilledNavy} onClick={load}>
              Refresh
            </button>
          </div>
        </div>

        {/* Global overdue banner */}
        {overdueCount > 0 && (
          <div className="max-w-6xl mx-auto px-4 pb-4">
            <div
              className="rounded-xl px-4 py-3 text-sm"
              style={{ background: "#FEF2F2", color: RED, border: "1px solid #FECACA" }}
            >
              ⚠️ {overdueCount} order{overdueCount > 1 ? "s are" : " is"} past the need date.
              Please review and assign/expedite tasks.
            </div>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div
          className="rounded-2xl bg-white shadow-sm"
          style={{ border: `1px solid ${SOFT}` }}
        >
          {err && <div className="alert alert-error m-4">{err}</div>}
          {busy && <div className="p-6">Loading…</div>}
          {!busy && rows.length === 0 && <div className="p-6">No orders found.</div>}

          {!busy && rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="table w-full">
                <thead
                  className="sticky top-0 z-0"
                  style={{ background: SOFT, color: NAVY }}
                >
                  <tr className="text-xs uppercase tracking-wide">
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Product</th>
                    <th>Need date</th>
                    <th>Status</th>
                    <th>Task status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: SOFT }}>
                  {rows.map((o, i) => {
                    const nd = pickNeedDate(o) || needDates[o._id] || null;
                    const pn = pickProductName(o) || productNames[o._id] || "-";

                    const status = String(o.status || "").toLowerCase();
                    const isSubmitted = status === "submitted";
                    const isCompleted = status === "completed";

                    const ts = taskSummaries[o._id] || {
                      byType: {},
                      prodAllDone: false,
                    };
                    const zebra = i % 2 ? "white" : "#FCFDFE";

                    const delivery = deliveryByOrder[o._id] || null;
                    const deliveryAssigned =
                      !!delivery && delivery.status !== "cancelled";

                    const mode = String(
                      o?.deliveryMode || o?.delivery_mode || ""
                    ).toLowerCase();
                    const isPickup = mode === "pickup";

                    const ndDate = nd ? new Date(nd) : null;
                    const overdue =
                      !!ndDate &&
                      ndDate.getTime() < todayStart().getTime() &&
                      !["completed", "ready"].includes(status);

                    const allowAssignTask = ![
                      "submitted",
                      "ready",
                      "completed",
                    ].includes(status);

                    // Effective status: when stage task is missing, show "reassign"
                    const effectiveStatus = (() => {
                      const s = String(status || "").toLowerCase();
                      if (s === "designing" && !ts.byType.designing)
                        return "reassign";
                      if (s === "printing" && !ts.byType.printing) return "reassign";
                      return s;
                    })();

                    return (
                      <tr key={o._id} style={{ background: zebra }}>
                        <td className="font-mono">{o.orderNo}</td>
                        <td>
                          {o.customerId?.first_name || o.customerId?.name}{" "}
                          {o.customerId?.last_name || ""}
                        </td>
                        <td className="max-w-xs truncate">{pn}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <span>{fmtDate(nd)}</span>
                            {overdue && (
                              <span
                                className="px-2 py-0.5 rounded-full text-[11px] font-medium"
                                style={{
                                  background: "#FEF2F2",
                                  color: RED,
                                  border: "1px solid #FECACA",
                                }}
                              >
                                Overdue
                              </span>
                            )}
                          </div>
                        </td>

                        <td>{orderStatusPill(effectiveStatus)}</td>

                        <td>
                          <div className="flex flex-col gap-2">
                            {taskPill("designing", ts.byType.designing)}
                            {taskPill("printing", ts.byType.printing)}
                          </div>
                        </td>

                        <td className="whitespace-nowrap">
                          <div className="flex items-center gap-2 flex-nowrap overflow-x-auto py-1">
                            <button
                              className="btn btn-sm shrink-0"
                              style={{ background: "white", borderColor: NAVY, color: NAVY }}
                              onClick={() => {
                                setFilter("all");
                                setDrawerOrder(o);
                                setDrawerOpen(true);
                              }}
                              disabled={isSubmitted}
                            >
                              👁 View Tasks
                            </button>

                            <button
                              className="btn btn-sm shrink-0"
                              style={{
                                borderColor: SOFT,
                                background: SOFT,
                                color: NAVY,
                              }}
                              onClick={() => {
                                setFilter("all");
                                navigate(`/owner/orders/${o._id}`);
                              }}
                            >
                              View details
                            </button>

                            {allowAssignTask && (
                              <button
                                className="btn btn-sm text-white shrink-0"
                                style={
                                  overdue
                                    ? {
                                        background: RED,
                                        borderColor: RED,
                                        color: "white",
                                      }
                                    : { background: NAVY, borderColor: NAVY, color: "white" }
                                }
                                onClick={() => openAssign(o)}
                                title={
                                  overdue
                                    ? "Need date passed – please assign/expedite"
                                    : "Assign Task"
                                }
                              >
                                Assign Task
                              </button>
                            )}

                            {isCompleted &&
                              (isPickup ? (
                                <button
                                  className="btn btn-sm shrink-0"
                                  style={{
                                    background: SOFT,
                                    color: NAVY,
                                    borderColor: SOFT,
                                  }}
                                  title="Customer pickup — no delivery assignment needed"
                                  disabled
                                >
                                  Pickup Delivery
                                </button>
                              ) : deliveryAssigned ? (
                                <button
                                  className="btn btn-sm shrink-0"
                                  style={{ background: "white", borderColor: NAVY, color: NAVY }}
                                  title="Delivery already assigned"
                                  onClick={() => navigate("/owner/deliveries")}
                                >
                                  Assigned Delivery
                                </button>
                              ) : (
                                <button
                                  className="btn btn-sm text-white shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                                  style={{ background: NAVY, borderColor: NAVY }}
                                  onClick={() => {
                                    setDeliveryOrder(o);
                                    setDeliveryOpen(true);
                                  }}
                                  disabled={!isDeliveryAllowed(o)}
                                  title={
                                    isDeliveryAllowed(o)
                                      ? ""
                                      : "Enable when order is Completed and delivery mode is 'Delivery'."
                                  }
                                >
                                  Assign Delivery
                                </button>
                              ))}
                          </div>

                          {overdue && (
                            <div className="text-xs mt-1" style={{ color: RED }}>
                              ⚠ Need date has passed. Please prioritize this order.
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Drawers & Modals */}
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
            ? pickNeedDate(assignOrder) || needDates[assignOrder?._id] || null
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
            ? pickNeedDate(deliveryOrder) || needDates[deliveryOrder?._id] || null
            : null
        }
        onCreated={() => navigate("/owner/deliveries")}
      />
    </div>
  );
}
