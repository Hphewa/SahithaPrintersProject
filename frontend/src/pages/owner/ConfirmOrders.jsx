// src/pages/owner/ConfirmOrders.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  API_BASE,
  listOrdersOwner,
  listTasksByOrder,
  updateTask,
  deleteTask,
  createNextPhase,
  getQuotation,    // used to hydrate need date & product name
  fetchProduct,    // used if quotation only has a product id
} from "../../services/api";
import AssignTaskModal from "./AssignTaskModal";

const STATUSES = ["assigned", "in_progress", "blocked", "done", "cancelled"];

function fmtDate(d) {
  if (!d) return "-";
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? "-" : dt.toLocaleDateString();
}

// read a need date already present on the row (order or embedded quotation)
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

// read a product name already present on the row (order or embedded quotation)
function pickProductName(o) {
  return (
    o?.product?.name ||
    o?.productName ||
    o?.quotationId?.product?.name ||
    o?.quotationId?.productName ||
    o?.quotation?.product?.name ||
    o?.quotation?.productName ||
    null
  );
}

/* ------------------ Drawer ------------------ */
function TasksDrawer({ open, onClose, order, refreshOrders }) {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = async () => {
    if (!order?._id) return;
    setBusy(true);
    setErr("");
    try {
      const items = await listTasksByOrder(order._id);
      setRows(items || []);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (open) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, order?._id]);

  const changeStatus = async (t, status) => {
    try {
      await updateTask(t._id, { status });
      await load();
      await refreshOrders?.();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };

  const onNextPhase = async (t) => {
    try {
      await createNextPhase(t._id);
      await load();
      await refreshOrders?.();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };

  const onRemove = async (t) => {
    if (!window.confirm("Delete this task?")) return;
    try {
      await deleteTask(t._id);
      await load();
      await refreshOrders?.();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 bg-black/30">
      <div className="absolute right-0 top-0 h-full w-full max-w-3xl bg-base-100 shadow-xl p-6 overflow-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold">Tasks – {order?.orderNo}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        {err && <div className="alert alert-error mb-3">{err}</div>}
        {busy && <div>Loading…</div>}
        {!busy && rows.length === 0 && <div>No tasks yet.</div>}

        <div className="space-y-3">
          {rows.map((t) => {
            const allowNext = t.status === "done" && t.type !== "delivery";
            const avatar =
              t?.assignedTo?.profile_image_path
                ? `${API_BASE}${t.assignedTo.profile_image_path}`
                : "";

            return (
              <div key={t._id} className="card bg-base-200">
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
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      {allowNext && (
                        <button className="btn btn-sm" onClick={() => onNextPhase(t)}>
                          Next phase →
                        </button>
                      )}
                      <button className="btn btn-sm btn-ghost" onClick={() => onRemove(t)}>
                        Delete
                      </button>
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

/* ------------------ Main page ------------------ */
export default function ConfirmOrders() {
  const navigate = useNavigate();

  const [filter, setFilter] = useState("submitted+confirmed");
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerOrder, setDrawerOrder] = useState(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignOrder, setAssignOrder] = useState(null);

  // caches hydrated from quotation/product
  const [needDates, setNeedDates] = useState({});
  const [productNames, setProductNames] = useState({});

  const load = async () => {
    setBusy(true);
    setErr("");
    try {
      let statusParam = "";
      if (filter === "confirmed") statusParam = "confirmed";
      if (filter === "ready") statusParam = "ready";
      if (filter === "submitted") statusParam = "submitted";

      const data = await listOrdersOwner({ status: statusParam });

      const filtered =
        filter === "in-progress"
          ? data.filter((o) => ["designing", "printing"].includes(o.status))
          : filter === "submitted+confirmed"
          ? data.filter((o) => ["submitted", "confirmed"].includes(o.status))
          : filter === "submitted"
          ? data.filter((o) => o.status === "submitted")
          : filter === "confirmed"
          ? data.filter((o) => o.status === "confirmed")
          : filter === "ready"
          ? data.filter((o) => o.status === "ready")
          : data;

      setRows(filtered);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  // Hydrate missing need dates & product names from quotation (and product if needed)
  useEffect(() => {
    if (!rows?.length) return;

    (async () => {
      const ndUpdates = {};
      const pnUpdates = {};

      await Promise.all(
        rows.map(async (o) => {
          const hasNd = pickNeedDate(o) || needDates[o._id];
          const hasPn = pickProductName(o) || productNames[o._id];

          if (hasNd && hasPn) return;

          // find a quotation id
          const qid =
            (typeof o?.quotationId === "string" && o.quotationId) ||
            o?.quotationId?._id ||
            o?.quotation?._id ||
            null;
          if (!qid) return;

          try {
            const q = await getQuotation(qid);

            // need date
            if (!hasNd) {
              const nd = q?.needDate || q?.need_date || null;
              if (nd) ndUpdates[o._id] = nd;
            }

            // product name directly from quotation
            let name = hasPn ? null : (q?.product?.name || q?.productName || null);

            // if still missing, try product id (q.productId or q.product?._id)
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
                } catch {
                  // ignore product fetch failure per row
                }
              }
            }

            if (!hasPn && name) pnUpdates[o._id] = name;
          } catch {
            // ignore per-row quotation failures
          }
        })
      );

      if (Object.keys(ndUpdates).length) setNeedDates((p) => ({ ...p, ...ndUpdates }));
      if (Object.keys(pnUpdates).length) setProductNames((p) => ({ ...p, ...pnUpdates }));
    })();
  }, [rows, needDates, productNames]);

  const openTasks = (o) => {
    setDrawerOrder(o);
    setDrawerOpen(true);
  };
  const openAssign = (o) => {
    setAssignOrder(o);
    setAssignOpen(true);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">Confirm Orders</h2>
        <div className="flex items-center gap-2">
          <select
            className="select select-bordered"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="submitted+confirmed">submitted + confirmed</option>
            <option value="submitted">submitted only</option>
            <option value="confirmed">confirmed only</option>
            <option value="in-progress">in-progress</option>
            <option value="ready">ready for pickup/delivery</option>
          </select>
          <button className="btn" onClick={load}>Refresh</button>
        </div>
      </div>

      {err && <div className="alert alert-error mb-3">{err}</div>}
      {busy && <div>Loading…</div>}
      {!busy && rows.length === 0 && <div>No orders found.</div>}

      {!busy && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Product</th>
                <th>Need date</th>
                <th>Status</th>
                <th>Tasks</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => {
                const nd = pickNeedDate(o) || needDates[o._id] || null;
                const pn = pickProductName(o) || productNames[o._id] || "-";
                const isSubmitted = (o.status || "").toLowerCase() === "submitted";

                return (
                  <tr key={o._id}>
                    <td className="font-mono">{o.orderNo}</td>
                    <td>
                      {o.customerId?.first_name || o.customerId?.name}{" "}
                      {o.customerId?.last_name || ""}
                    </td>
                    <td className="max-w-xs truncate">{pn}</td>
                    <td>{fmtDate(nd)}</td>
                    <td><span className="badge">{o.status}</span></td>
                    <td><span className="badge">0</span></td>
                    <td className="flex gap-2">
                      <button
                        className="btn btn-sm"
                        onClick={() => openTasks(o)}
                        disabled={isSubmitted}
                      >
                        👁 View Tasks
                      </button>
                      <button
                        className="btn btn-sm"
                        onClick={() => navigate(`/owner/orders/${o._id}`)}
                      >
                        View details
                      </button>
                      <button
                        className="btn btn-sm bg-blue-600 hover:bg-blue-700 text-white border-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
                        onClick={() => openAssign(o)}
                        disabled={isSubmitted}
                      >
                        Assign Task
                      </button>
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
      />
    </div>
  );
}
