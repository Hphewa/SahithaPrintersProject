// frontend/src/pages/supplier/SupplierSupplyOrderDetail.jsx
import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getMySupplyOrder, supplierVerifySupplyPayment, API_BASE } from "../../services/api";

/* ---------- Theme & helpers ---------- */
const NAVY = "#0B2A6B";
const NAVY_SOFT = "rgba(11,42,107,0.92)";
const BG = "#F3F5F8";
const BORDER = "#E9EDF1";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString() : "—");
const fmtLKR = (n) =>
  typeof n === "number" && isFinite(n)
    ? new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(n)
    : "—";
const absUrl = (u) => (!u ? null : (() => { try { return new URL(u, API_BASE).href; } catch { return null; } })());

/* ---------- Small UI ---------- */
function Pill({ tone="gray", children }) {
  const map = {
    gray:  "bg-gray-100 text-gray-700 ring-1 ring-gray-200",
    amber: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    blue:  "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
    green: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    red:   "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  };
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${map[tone]}`}>{children}</span>;
}
function Card({ title, children }) {
  return (
    <div className="rounded-2xl bg-white border shadow-sm p-4" style={{borderColor:BORDER}}>
      <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">{title}</div>
      {children}
    </div>
  );
}
function Info({ label, value }) {
  return (
    <div className="rounded-xl p-3" style={{ background: BG, border: `1px solid ${BORDER}` }}>
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-sm font-medium mt-0.5">{value}</div>
    </div>
  );
}

/* ---------- Payment card (verify/reject) ---------- */
function PaymentCard({ title, amount, verified, receiptUrl, onPreview, onVerify, onReject }) {
  const badge = verified ? <Pill tone="green">Verified</Pill> : amount ? <Pill tone="amber">Pending</Pill> : <Pill tone="gray">Not submitted</Pill>;
  return (
    <div className="rounded-2xl bg-white border shadow-sm p-4" style={{borderColor:BORDER}}>
      <div className="flex items-center justify-between mb-2">
        <div className="text-sm text-gray-700 font-medium">{title} payment</div>
        {badge}
      </div>
      <div className="text-lg font-semibold">{amount != null ? fmtLKR(amount) : "—"}</div>
      <div className="mt-3 flex flex-wrap gap-2 items-center">
        {receiptUrl ? (
          <>
            <button className="btn btn-xs btn-outline" onClick={() => onPreview(receiptUrl)}>Preview</button>
            <a className="btn btn-xs" href={receiptUrl} target="_blank" rel="noreferrer">Open receipt</a>
          </>
        ) : (
          <span className="text-sm text-gray-500">No receipt uploaded</span>
        )}
        {amount != null && !verified && (
          <>
            <button className="btn btn-xs btn-primary" onClick={onVerify}>Verify</button>
            <button className="btn btn-xs btn-outline btn-error" onClick={onReject}>Reject</button>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Timeline ---------- */
const STEPS = ["pending","confirmed","delivered","received"];
function Timeline({ status }) {
  const s = (status||"").toLowerCase();
  const idx = STEPS.indexOf(s);
  const cancelled = s === "cancelled";
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {STEPS.map((step, i) => {
        const active = !cancelled && idx >= i;
        return (
          <div key={step} className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-full grid place-items-center text-[11px]"
                 style={{ background: active ? "#0ea5e9" : "#e5e7eb", color: active ? "#fff" : "#374151", border:`1px solid ${BORDER}`}}
                 title={step}>
              {i+1}
            </div>
            <div className="text-xs capitalize text-gray-700">{step}</div>
            {i < STEPS.length - 1 && <div className="w-8 h-px bg-gray-300 mx-1" />}
          </div>
        );
      })}
      {cancelled && (<><div className="w-8 h-px bg-gray-300 mx-1" /><Pill tone="red">cancelled</Pill></>)}
    </div>
  );
}

/* ---------- Page ---------- */
export default function SupplierSupplyOrderDetail() {
  const { id } = useParams();
  const [row, setRow] = useState(null);
  const [err, setErr] = useState("");
  const [preview, setPreview] = useState({ open:false, url:"" });

  const load = async () => {
    try {
      setErr("");
      const data = await getMySupplyOrder(id);
      setRow(data);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message || "Request failed");
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const unit  = row?.unitPrice ?? row?.initialUnitPrice ?? null;
  const total = unit != null ? Number(row?.quantity || 0) * unit : null;

  const payBadge = useMemo(() => {
    if (!row) return { label: "—", tone: "gray" };
    const adv = row.advancePayment, fin = row.finalPayment, mode = row.paymentMode || "advance";
    if (mode === "full") {
      if (!fin?.amount) return { label: "Awaiting full payment", tone: "gray" };
      if (fin?.amount && !fin?.verified) return { label: "Full payment pending", tone: "amber" };
      return { label: "Paid (verified)", tone: "green" };
    }
    if (!adv?.amount) return { label: "Awaiting advance", tone: "gray" };
    if (adv?.amount && !adv?.verified) return { label: "Advance pending", tone: "amber" };
    if (!fin?.amount) return { label: "Awaiting final", tone: "blue" };
    if (fin?.amount && !fin?.verified) return { label: "Final pending", tone: "amber" };
    return { label: "All payments verified", tone: "green" };
  }, [row]);

  async function onVerify(kind, ok) {
    const label = kind === "advance" ? "advance" : "final";
    const msg = ok ? `Verify ${label} payment?` : `Reject ${label} payment? (marks as not-verified)`;
    if (!window.confirm(msg)) return;
    await supplierVerifySupplyPayment(id, kind, ok);
    await load();
  }

  if (err)   return <div className="max-w-6xl mx-auto p-4 text-red-600">{err}</div>;
  if (!row)  return <div className="max-w-6xl mx-auto p-4">Loading…</div>;

  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      {/* Header */}
      <div className="w-full" style={{ background:`linear-gradient(90deg, ${NAVY} 0%, ${NAVY_SOFT} 100%)`, color:"#fff" }}>
        <div className="mx-auto px-6 py-6" style={{ width:"98vw", maxWidth:1200 }}>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl md:text-3xl font-bold">Supply Order</h1>
              <div className="mt-3 rounded-2xl p-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                   style={{ background:"rgba(255,255,255,0.12)", border:"1px solid rgba(255,255,255,0.28)", backdropFilter:"blur(2px)" }}>
                <div className="min-w-0">
                  <div className="text-[11px] uppercase tracking-wide opacity-80">Material</div>
                  <div className="font-semibold truncate">{row.material?.name || "—"}</div>
                  <div className="text-sm opacity-90 truncate">{row.material?.materialId || "—"} • {row.material?.category || "—"}</div>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] uppercase tracking-wide opacity-80">Supplier</div>
                  <div className="font-semibold truncate">{row.supplier?.name || "—"}</div>
                  <div className="text-sm opacity-90 truncate">{row.supplier?.company_name || "—"}</div>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] uppercase tracking-wide opacity-80">Order info</div>
                  <div className="font-semibold truncate">{row.quantity ?? 0} {row.material?.uom || ""}</div>
                  <div className="text-sm opacity-90 truncate">Status: {row.status}</div>
                </div>
              </div>
            </div>
            <Link className="rounded-lg px-4 py-2 text-sm font-medium shrink-0" style={{ background:"rgba(255,255,255,0.15)" }} to="/supplier/supply-orders">Back to list</Link>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="mx-auto px-6 py-6" style={{ width:"98vw", maxWidth:1200 }}>
        <div className="rounded-2xl p-4 mb-5 bg-white border" style={{borderColor:BORDER}}>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <Timeline status={row.status} />
            <div className="flex items-center gap-2">
              <Pill tone={
                row.status === "pending" ? "amber"
                : row.status === "confirmed" ? "blue"
                : row.status === "delivered" ? "green"
                : row.status === "cancelled" ? "red" : "gray"
              }>{row.status}</Pill>
              <div className="text-sm text-gray-700">Payment: <Pill tone={payBadge.tone}>{payBadge.label}</Pill></div>
            </div>
          </div>
        </div>

        {/* Quick facts */}
        <div className="grid md:grid-cols-3 gap-4">
          <Card title="Unit price"><div className="font-medium">{unit != null ? fmtLKR(unit) : "—"}</div></Card>
          <Card title="Total"><div className="font-medium">{total != null ? fmtLKR(total) : "—"}</div></Card>
          <Card title="Terms">
            <div className="font-medium capitalize">{row.paymentMode || "advance"}</div>
            {row.paymentMode === "advance" && <div className="text-xs text-gray-500">{row.advancePercent || 50}% advance</div>}
          </Card>

          <Card title="Need by"><div className="font-medium">{fmtDate(row.needDate)}</div></Card>
          <Card title="Supplier ETA"><div className="font-medium">{fmtDate(row.supplierEtaDate)}</div></Card>
          <Card title="Timestamps">
            <div className="text-sm">Confirmed: <b>{fmtDateTime(row.confirmedAt)}</b></div>
            <div className="text-sm">Delivered: <b>{fmtDateTime(row.deliveredAt)}</b></div>
          </Card>
        </div>

        {/* Payments */}
        <h2 className="text-lg font-semibold mt-8 mb-3" style={{ color: NAVY }}>Payments</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <PaymentCard
            title="Advance"
            amount={row.advancePayment?.amount}
            verified={!!row.advancePayment?.verified}
            receiptUrl={row.advancePayment?.receipt?.url ? absUrl(row.advancePayment.receipt.url) : null}
            onPreview={(url)=>setPreview({open:true, url})}
            onVerify={()=>onVerify("advance", true)}
            onReject={()=>onVerify("advance", false)}
          />
          <PaymentCard
            title="Final"
            amount={row.finalPayment?.amount}
            verified={!!row.finalPayment?.verified}
            receiptUrl={row.finalPayment?.receipt?.url ? absUrl(row.finalPayment.receipt.url) : null}
            onPreview={(url)=>setPreview({open:true, url})}
            onVerify={()=>onVerify("final", true)}
            onReject={()=>onVerify("final", false)}
          />
        </div>

        {/* Note */}
        {row.note && (
          <>
            <h2 className="text-lg font-semibold mt-8 mb-3" style={{ color: NAVY }}>Note</h2>
            <div className="rounded-2xl bg-white border shadow-sm p-4" style={{borderColor:BORDER}}>{row.note}</div>
          </>
        )}
      </div>

      {/* Receipt preview modal */}
      {preview.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={()=>setPreview({open:false, url:""})}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[85vh] overflow-hidden border" style={{borderColor:BORDER}} onClick={(e)=>e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b" style={{borderColor:BORDER}}>
              <div className="font-semibold">Receipt preview</div>
              <button className="btn btn-ghost btn-xs" onClick={()=>setPreview({open:false, url:""})}>✕</button>
            </div>
            <div className="p-4 overflow-auto">
              {/\.pdf(\?|$)/i.test(preview.url)
                ? <iframe title="receipt" src={absUrl(preview.url)} className="w-full h-[65vh]" />
                : <img alt="receipt" src={absUrl(preview.url)} className="max-h-[65vh] mx-auto object-contain" />
              }
              <a className="underline mt-3 inline-block" href={absUrl(preview.url)} target="_blank" rel="noreferrer">Open in new tab</a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
