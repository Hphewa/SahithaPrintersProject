import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  getSupplyOrder,
  receiveSupplyOrder,
  uploadSupplyAdvanceReceipt,
  uploadSupplyFinalReceipt,
  API_BASE,
} from "../../services/api";

/* ---------- Formatters ---------- */
const fmtDate = (d) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit",
    });
  } catch {
    return "—";
  }
};
const fmtDateTime = (d) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleString();
  } catch {
    return "—";
  }
};
const fmtLKR = (n) =>
  typeof n === "number" && isFinite(n)
    ? new Intl.NumberFormat("en-LK", {
        style: "currency",
        currency: "LKR",
      }).format(n)
    : "—";

/* ---------- Theme ---------- */
const T = {
  bgPage: "#F5F7FB",
  headerA: "#0B1F44",
  headerB: "#0E2A66",
  border: "#D8E0EA",
  blueSoft:   "#E8F1FF",
  indigoSoft: "#EBEDFF",
  greenSoft:  "#E6FBF2",
  amberSoft:  "#FFEBD6",
  purpleSoft: "#F1ECFF",
  shadow:
    "0 1px 1px rgba(16,24,40,0.02), 0 4px 10px rgba(16,24,40,0.06), inset 0 0 0 1px rgba(255,255,255,0.6)",
};

const STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-800",
  confirmed: "bg-sky-50 text-sky-800",
  delivered: "bg-indigo-50 text-indigo-700",
  received: "bg-emerald-50 text-emerald-800",
  cancelled: "bg-rose-50 text-rose-800",
};

const STATUS_STEPS = ["pending", "confirmed", "delivered", "received"];

/* ---------- Helpers ---------- */
function absUrl(u) {
  if (!u) return null;
  try {
    return new URL(u).href;
  } catch {
    const base = API_BASE.replace(/\/$/, "");
    return `${base}${u.startsWith("/") ? "" : "/"}${u}`;
  }
}

/* ---------- UI atoms ---------- */
function Card({ children, tint = "#fff", title, sub, right, border = T.border, className = "" }) {
  return (
    <div
      className={`rounded-2xl p-4 ${className}`}
      style={{
        background: tint,
        border: `1px solid ${border}`,
        boxShadow: T.shadow,
      }}
    >
      {(title || right || sub) && (
        <div className="flex items-start justify-between gap-3 mb-2">
          <div>
            {title && <h3 className="font-semibold">{title}</h3>}
            {sub && <div className="text-xs text-gray-700 mt-0.5">{sub}</div>}
          </div>
          {right}
        </div>
      )}
      {children}
    </div>
  );
}

function Stat({ label, value, hint }) {
  return (
    <div
      className="rounded-xl p-3"
      style={{
        background: "#FFFFFF",
        border: `1px solid ${T.border}`,
        boxShadow: T.shadow,
      }}
    >
      <div className="text-xs text-gray-600">{label}</div>
      <div className="text-lg font-semibold mt-0.5">{value}</div>
      {hint ? <div className="text-[11px] text-gray-600 mt-0.5">{hint}</div> : null}
    </div>
  );
}

function StatusPill({ status }) {
  const s = (status || "").toLowerCase();
  const cls = STATUS_STYLES[s] || "bg-gray-100 text-gray-700";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {status || "—"}
    </span>
  );
}

function Timeline({ status }) {
  const s = (status || "").toLowerCase();
  const currentIdx = STATUS_STEPS.indexOf(s);
  const cancelled = s === "cancelled";
  return (
    <div className="flex items-center gap-3 flex-wrap">
      {STATUS_STEPS.map((step, idx) => {
        const active = currentIdx >= idx && !cancelled;
        return (
          <div key={step} className="flex items-center gap-2">
            <div
              className="h-6 w-6 rounded-full grid place-items-center text-[11px]"
              style={{
                background: active ? "#0ea5e9" : "#e5e7eb",
                color: active ? "#fff" : "#374151",
                border: `1px solid ${T.border}`,
              }}
              title={step}
            >
              {idx + 1}
            </div>
            <div className="text-xs capitalize text-gray-700">{step}</div>
            {idx < STATUS_STEPS.length - 1 && <div className="w-8 h-px bg-gray-300 mx-1" />}
          </div>
        );
      })}
      {cancelled && (
        <>
          <div className="w-8 h-px bg-gray-300 mx-1" />
          <span className="text-xs font-semibold rounded-full px-2 py-0.5 bg-rose-50 text-rose-800">
            cancelled
          </span>
        </>
      )}
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div
      className="rounded-xl p-3"
      style={{
        background: "#FFFFFF",
        border: `1px solid ${T.border}`,
        boxShadow: T.shadow,
      }}
    >
      <div className="text-xs text-gray-600">{label}</div>
      <div className="text-sm font-medium mt-0.5">{value}</div>
    </div>
  );
}

//* ---------- Single combined payment progress (VERIFIED ONLY) ---------- */
function PaymentProgress({ total, advVerified = 0, finVerified = 0 }) {
  if (!(total > 0)) return null;
  const paid = Math.max(0, (advVerified || 0) + (finVerified || 0));
  const pct = Math.max(0, Math.min(100, Math.round((paid / total) * 100)));
  return (
    <Card tint={T.greenSoft} border={T.border} title="Payment progress" sub="Counts only verified receipts">
      <div className="flex items-center justify-between text-[12px] text-gray-800 mb-2">
        <span>Paid {fmtLKR(paid)} / {fmtLKR(total)}</span>
        <span>{pct}%</span>
      </div>
      <div className="h-3 w-full rounded-full overflow-hidden" style={{ background: "#E7F3ED", border: `1px solid ${T.border}` }}>
        <div className="h-3" style={{ width: `${pct}%`, background: "linear-gradient(90deg,#0EA5A1,#047857)" }} />
      </div>
    </Card>
  );
}


/* ---------- Simplified Payment cards (Paid + Due only) ---------- */
function PaymentCard({
  title,
  enabled,
  paidAmount = 0,
  dueAmount = 0,
  verified = false,
  rejected = false,
  needsReview = false,
  receiptUrl = null,
  file,
  setFile,
  onUpload,
  helper,
  tint = "#fff",
  accent = "#0B1F44",
}) {
  const status = rejected
    ? { text: "Rejected", cls: "bg-rose-50 text-rose-700" }
    : needsReview
    ? { text: "Waiting supplier verification", cls: "bg-sky-50 text-sky-700" }
    : paidAmount > 0
    ? verified
      ? { text: "Paid • Verified", cls: "bg-emerald-50 text-emerald-700" }
      : { text: "Paid • Pending verify", cls: "bg-amber-50 text-amber-700" }
    : enabled
    ? { text: "Pending", cls: "bg-sky-50 text-sky-700" }
    : { text: "Unavailable", cls: "bg-gray-100 text-gray-600" };

  return (
    <Card
      tint={tint}
      border={T.border}
      title={title}
      sub={helper}
      right={<span className={`text-xs font-semibold rounded-full px-2.5 py-0.5 ${status.cls}`}>{status.text}</span>}
    >
      <div className="grid sm:grid-cols-2 gap-3">
        <Info label="Paid" value={fmtLKR(Number(paidAmount) || 0)} />
        <Info label="Due" value={dueAmount == null ? "—" : fmtLKR(dueAmount)} />
      </div>

      <div className="mt-3 flex flex-col lg:flex-row lg:items-center gap-2">
        {receiptUrl ? (
          <a href={receiptUrl} target="_blank" rel="noreferrer" className="underline text-sm">
            Open receipt
          </a>
        ) : (
          <span className="text-sm text-gray-700">No receipt uploaded</span>
        )}

        <div className="flex-1" />

        <form className="flex flex-col sm:flex-row gap-2" onSubmit={onUpload}>
          <label
            className={`inline-flex items-center justify-center px-3 py-2 rounded-lg text-sm cursor-pointer border ${
              enabled ? "opacity-100" : "opacity-60 cursor-not-allowed"
            }`}
            style={{ borderColor: T.border, background: "#FFFFFF" }}
          >
            <input
              type="file"
              className="hidden"
              disabled={!enabled}
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            {file ? file.name : "Choose file"}
          </label>

          <button
            className="rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60"
            style={{ background: enabled ? accent : "#94a3b8", color: "#fff" }}
            disabled={!enabled || !file}
          >
            Upload receipt
          </button>
        </form>

        {rejected && (
          <div className="text-[12px] text-rose-700 mt-2">
            Receipt was rejected by supplier. Please check and upload again.
          </div>
        )}
      </div>
    </Card>
  );
}

/* =======================================================
   SupplyOrderDetail
   ======================================================= */
export default function SupplyOrderDetail() {
  const { id } = useParams();
  const nav = useNavigate();

  const [row, setRow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [receiveQty, setReceiveQty] = useState("");
  const [advFile, setAdvFile] = useState(null);
  const [finalFile, setFinalFile] = useState(null);

  async function load() {
    setLoading(true);
    setErr("");
    try {
      const data = await getSupplyOrder(id);
      setRow(data?.data || data);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, [id]); // eslint-disable-line

  const remaining = useMemo(() => {
    if (!row) return 0;
    const rcv = Number(row.receivedQty || 0);
    return Math.max(0, Number(row.quantity || 0) - rcv);
  }, [row]);

  const canReceive = row?.status === "delivered" && remaining > 0;

  const unit = row?._pricing?.unit ?? row?.unitPrice ?? row?.initialUnitPrice ?? null;
  const total = row?._pricing?.total ?? (unit != null ? unit * (row?.quantity || 0) : null);
  const advDue = row?._pricing?.advanceDue ?? null;

  // ---------- VERIFIED-ONLY amounts for the progress bar ----------
  const advVerified = row?.advancePayment?.verified ? (row?.advancePayment?.amount || 0) : 0;
  const finVerified = row?.finalPayment?.verified ? (row?.finalPayment?.amount || 0) : 0;

  // ---------- Banners (rejected vs awaiting verify) ----------
  const anyRejected =
    !!(row?.advancePayment?.rejected || row?.finalPayment?.rejected);

  const anyAwaitingVerify =
    (!row?.advancePayment?.verified && !row?.advancePayment?.rejected && !!row?.advancePayment?.amount) ||
    (!row?.finalPayment?.verified   && !row?.finalPayment?.rejected   && !!row?.finalPayment?.amount);

  async function doReceive(e) {
    e.preventDefault();
    if (!canReceive) return;
    const qty = Number(receiveQty);
    if (!qty || qty <= 0) return alert("Enter a valid quantity.");
    if (qty > remaining) {
      if (!window.confirm(`You entered ${qty} which exceeds remaining ${remaining}. Continue?`)) return;
    }
    try {
      await receiveSupplyOrder(row._id, { qty, note: "Receive from order view" });
      setReceiveQty("");
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  }

  // Uploads (re-upload will flip any rejected back to "needs supplier verify" on backend)
  async function uploadAdvance(e) {
    e.preventDefault();
    if (!row) return;
    if (row.paymentMode === "full") return alert("Advance is not applicable (full payment mode).");

    let amount = advDue;
    if (amount == null) {
      if (unit == null || total == null) return alert("Cannot compute advance – missing unit price.");
      const pct = Number(row.advancePercent || 50);
      amount = Math.round((total * pct) / 100);
    }
    if (!(amount > 0)) return alert("Computed advance amount is invalid.");
    try {
      await uploadSupplyAdvanceReceipt(row._id, { amount, file: advFile });
      setAdvFile(null);
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  }

  async function uploadFinal(e) {
    e.preventDefault();
    if (!row) return;
    if (total == null) return alert("Cannot compute final amount – missing unit price.");
    const already = Number(row?.advancePayment?.amount || 0);
    const amount = Math.max(0, total - already);
    if (!(amount > 0)) return alert("Computed final amount is zero. Nothing to upload.");
    try {
      await uploadSupplyFinalReceipt(row._id, { amount, file: finalFile });
      setFinalFile(null);
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[50vh] grid place-items-center" style={{ background: T.bgPage }}>
        <div className="animate-pulse text-gray-600">Loading…</div>
      </div>
    );
  }
  if (err) {
    return (
      <div className="max-w-5xl mx-auto p-6">
        <div
          className="mb-4 rounded-lg px-4 py-3 text-sm"
          style={{ background: "#fff1f2", border: "1px solid #fecdd3", color: "#881337" }}
        >
          {err}
        </div>
        <button
          className="rounded-lg px-4 py-2 text-sm"
          style={{ border: `1px solid ${T.border}`, background: "#fff" }}
          onClick={() => nav(-1)}
        >
          Back
        </button>
      </div>
    );
  }
  if (!row) return null;

  return (
    <div style={{ background: T.bgPage, minHeight: "100vh" }}>
      {/* ======= Header ======= */}
      <div
        className="w-full"
        style={{
          background: `linear-gradient(90deg, ${T.headerA} 0%, ${T.headerB} 100%)`,
          color: "#fff",
        }}
      >
        <div className="mx-auto px-6 py-6" style={{ width: "98vw", maxWidth: 1200 }}>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight">Supply Order</h1>

              {/* META STRIP */}
              <div
                className="mt-3 rounded-2xl p-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                style={{
                  background: "rgba(255,255,255,0.12)",
                  border: "1px solid rgba(255,255,255,0.28)",
                  backdropFilter: "blur(2px)",
                }}
              >
                <MetaItem
                  label="Material"
                  primary={row.material?.name}
                  secondary={`${row.material?.materialId || "—"} • ${row.material?.category || "—"}`}
                  icon={<svg width="16" height="16" fill="currentColor" className="opacity-90"><path d="M2 2h12v4H2V2zm0 6h12v6H2V8zm2-4h2v2H4V4zm0 6h2v2H4v-2zm4-6h2v2H8V4zm0 6h2v2H8v-2z" /></svg>}
                />
                <MetaItem
                  label="Supplier"
                  primary={row.supplier?.name}
                  secondary={row.supplier?.company_name || "—"}
                  icon={<svg width="16" height="16" fill="currentColor" className="opacity-90"><path d="M8 2a3 3 0 110 6 3 3 0 010-6zM2 14a6 6 0 1112 0H2z" /></svg>}
                />
                <MetaItem
                  label="Order info"
                  primary={`${row.quantity ?? 0} ${row.material?.uom ? row.material.uom : ""}`.trim()}
                  secondary={`Status: ${row.status || "—"}`}
                  icon={<svg width="16" height="16" fill="currentColor" className="opacity-90"><path d="M3 3h10v2H3V3zm0 4h10v2H3V7zm0 4h7v2H3v-2z" /></svg>}
                />
              </div>
            </div>

            <Link
              to="/inventory/supply-orders"
              className="rounded-lg px-4 py-2 text-sm font-medium shrink-0"
              style={{ background: "rgba(255,255,255,0.15)" }}
            >
              Back to list
            </Link>
          </div>
        </div>
      </div>
      {/* ======= /Header ======= */}

      <div className="mx-auto px-6 py-6" style={{ width: "98vw", maxWidth: 1200 }}>
        {/* Notices */}
        {anyRejected && (
          <div className="mb-4 rounded-lg px-4 py-3 text-sm"
               style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#7F1D1D" }}>
            A receipt was <b>rejected by supplier</b>. Please review and upload a new receipt.
          </div>
        )}
        {!anyRejected && anyAwaitingVerify && (
          <div className="mb-4 rounded-lg px-4 py-3 text-sm"
               style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", color: "#1E3A8A" }}>
            Waiting for supplier to verify the uploaded receipt.
          </div>
        )}

        {/* Status & pill */}
        <Card tint={T.indigoSoft} border={T.border} className="mb-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <Timeline status={row.status} />
            <StatusPill status={row.status} />
          </div>
        </Card>

        {/* Snapshot */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Stat label="Ordered qty" value={row.quantity} />
          <Stat label="Received qty" value={row.receivedQty || 0} />
          <Stat label="Remaining" value={remaining} />
          <Stat label="Unit price" value={unit != null ? fmtLKR(unit) : "—"} />
          <Stat label="Total" value={total != null ? fmtLKR(total) : "—"} />
        </div>

        {/* Grid: Pricing/Dates */}
        <div className="grid lg:grid-cols-2 gap-6 mt-6">
          <Card
            tint={T.blueSoft}
            border={T.border}
            title="Pricing & terms"
            sub="Supplier-set unit price and agreed payment terms"
          >
            <div className="grid sm:grid-cols-3 gap-3 mt-1">
              <Info label="Unit price" value={unit != null ? fmtLKR(unit) : "—"} />
              <Info label="Total" value={total != null ? fmtLKR(total) : "—"} />
              <Info
                label="Terms"
                value={
                  row.paymentMode === "full"
                    ? "Full up-front"
                    : `Advance ${row.advancePercent || 50}%${
                        row.paymentMode !== "full" && row?._pricing?.advanceDue != null
                          ? ` • Due ${fmtLKR(row._pricing.advanceDue)}`
                          : ""
                      }`
                }
              />
            </div>
          </Card>

          <Card tint={T.indigoSoft} border={T.border} title="Dates" sub="Milestones & deadlines">
            <div className="grid sm:grid-cols-4 gap-3 mt-1">
              <Info label="Need by" value={fmtDate(row.needDate)} />
              <Info label="Supplier ETA" value={fmtDate(row.supplierEtaDate)} />
              <Info label="Confirmed" value={fmtDateTime(row.confirmedAt)} />
              <Info label="Delivered" value={fmtDateTime(row.deliveredAt)} />
            </div>
          </Card>
        </div>

        {/* VERIFIED-ONLY progress */}
        <div className="mt-6">
          <PaymentProgress
            total={total || 0}
            advVerified={advVerified}
            finVerified={finVerified}
          />
        </div>

        {/* Payment cards */}
        <div className="grid lg:grid-cols-2 gap-6 mt-6 mb-6">
          <PaymentCard
            title="Advance payment"
            enabled={row.status === "confirmed" && row.paymentMode !== "full"}
            paidAmount={row.advancePayment?.amount ?? 0}
            dueAmount={
              row.paymentMode === "full"
                ? 0
                : row?._pricing?.advanceDue ??
                  (total != null ? Math.round(total * (Number(row.advancePercent || 50) / 100)) : null)
            }
            verified={!!row.advancePayment?.verified}
            rejected={!!row.advancePayment?.rejected}
            needsReview={!!row.advancePayment?.needsReview}
            receiptUrl={row.advancePayment?.receipt?.url ? absUrl(row.advancePayment.receipt.url) : null}
            file={advFile}
            setFile={setAdvFile}
            onUpload={uploadAdvance}
            helper={
              row.paymentMode === "full"
                ? "Full up-front payment – advance not applicable."
                : `Terms: Advance ${row.advancePercent || 50}%`
            }
            tint={T.greenSoft}
            accent="#0F766E"
          />

          <PaymentCard
            title="Final payment"
            enabled={row.status === "received"}
            paidAmount={row.finalPayment?.amount ?? 0}
            dueAmount={
              total != null
                ? Math.max(0, total - (row.advancePayment?.amount ?? 0) - (row.finalPayment?.amount ?? 0))
                : null
            }
            verified={!!row.finalPayment?.verified}
            rejected={!!row.finalPayment?.rejected}
            needsReview={!!row.finalPayment?.needsReview}
            receiptUrl={row.finalPayment?.receipt?.url ? absUrl(row.finalPayment.receipt.url) : null}
            file={finalFile}
            setFile={setFinalFile}
            onUpload={uploadFinal}
            helper="Available after items are fully received"
            tint={T.purpleSoft}
            accent={T.headerA}
          />
        </div>

        {/* Note */}
        {row.note ? (
          <Card tint="#FFFFFF" border={T.border} title="Note" className="mb-6">
            <div className="text-sm">{row.note}</div>
          </Card>
        ) : null}

        {/* Receive items */}
        {canReceive ? (
          <Card
            tint={T.amberSoft}
            border={T.border}
            title="Receive items"
            sub="Allowed while status is delivered"
            className="mb-10"
          >
            <form className="mt-2 flex flex-col sm:flex-row gap-2" onSubmit={doReceive}>
              <input
                className="w-full sm:w-40 rounded-lg px-3 py-2 border focus:outline-none focus:ring-2 focus:ring-[rgba(11,31,68,0.15)]"
                style={{ borderColor: T.border, background: "#fff" }}
                type="number"
                min="1"
                placeholder={`Remaining ${remaining}`}
                value={receiveQty}
                onChange={(e) => setReceiveQty(e.target.value)}
              />
              <button className="rounded-lg px-4 py-2 text-sm font-semibold" style={{ background: T.headerA, color: "#fff" }}>
                Receive
              </button>
              <button
                className="rounded-lg px-4 py-2 text-sm"
                style={{ border: `1px solid ${T.border}`, background: "#fff" }}
                type="button"
                onClick={() => setReceiveQty(String(remaining))}
              >
                Fill remaining
              </button>
            </form>
          </Card>
        ) : (
          <Card tint="#FFFFFF" border={T.border} title="Receive items" className="mb-10">
            <div className="text-sm text-gray-700">
              {row.status === "received" && <>This order was fully received{row.receivedAt ? <> on <strong>{fmtDateTime(row.receivedAt)}</strong>.</> : "."}</>}
              {row.status === "cancelled" && <> Order was cancelled; receiving is disabled.</>}
              {row.status === "pending" && <> Supplier hasn’t confirmed/delivered yet.</>}
              {row.status === "confirmed" && <> Awaiting delivery from supplier.</>}
              {row.status === "delivered" && remaining === 0 && <> All items already received.</>}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

/* small helper used above */
function MetaItem({ icon, label, primary, secondary }) {
  return (
    <div className="flex gap-3 items-start min-w-0">
      <div
        className="h-9 w-9 rounded-lg grid place-items-center shrink-0"
        style={{
          background: "rgba(255,255,255,0.14)",
          border: "1px solid rgba(255,255,255,0.25)",
        }}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-wide opacity-80">{label}</div>
        <div className="font-semibold truncate">{primary || "—"}</div>
        {secondary ? <div className="text-sm opacity-90 truncate">{secondary}</div> : null}
      </div>
    </div>
  );
}
