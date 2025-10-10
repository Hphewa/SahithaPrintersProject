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

/* ---------- Mini UI atoms ---------- */
function Pill({ tone = "gray", children }) {
  const map = {
    gray:  "bg-slate-100 text-slate-700 ring-1 ring-slate-300",
    amber: "bg-amber-100 text-amber-800 ring-1 ring-amber-300",
    blue:  "bg-sky-100 text-sky-800 ring-1 ring-sky-300",
    green: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300",
    red:   "bg-rose-100 text-rose-800 ring-1 ring-rose-300",
    indigo:"bg-indigo-100 text-indigo-800 ring-1 ring-indigo-300",
    cyan:  "bg-cyan-100 text-cyan-800 ring-1 ring-cyan-300",
    violet:"bg-violet-100 text-violet-800 ring-1 ring-violet-300",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${map[tone]}`}>
      {children}
    </span>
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

function SectionCard({ title, children }) {
  return (
    <div className="rounded-2xl bg-white border shadow-sm p-4" style={{ borderColor: BORDER }}>
      {title && <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">{title}</div>}
      {children}
    </div>
  );
}

/* ---------- Status timeline ---------- */
const STEPS = ["pending", "confirmed", "delivered", "received"];
function Timeline({ status }) {
  const s = (status || "").toLowerCase();
  const idx = STEPS.indexOf(s);
  const cancelled = s === "cancelled";
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {STEPS.map((step, i) => {
        const active = !cancelled && idx >= i;
        return (
          <div key={step} className="flex items-center gap-2">
            <div
              className="h-6 w-6 rounded-full grid place-items-center text-[11px]"
              style={{
                background: active ? "#0ea5e9" : "#e5e7eb",
                color: active ? "#fff" : "#374151",
                border: `1px solid ${BORDER}`,
              }}
              title={step}
            >
              {i + 1}
            </div>
            <div className="text-xs capitalize text-gray-700">{step}</div>
            {i < STEPS.length - 1 && <div className="w-8 h-px bg-gray-300 mx-1" />}
          </div>
        );
      })}
      {cancelled && (
        <>
          <div className="w-8 h-px bg-gray-300 mx-1" />
          <Pill tone="red">cancelled</Pill>
        </>
      )}
    </div>
  );
}

/* ---------- Colorful unified progress (NO mid marker) ---------- */
function PaymentProgress({ total, advance = 0, finalAmt = 0 }) {
  if (!(total > 0)) return null;
  const paid = Math.max(0, (advance || 0) + (finalAmt || 0));
  const pct = Math.max(0, Math.min(100, Math.round((paid / total) * 100)));
  const remain = Math.max(0, total - paid);

  return (
    <div className="rounded-2xl p-4 border shadow-sm" style={{ background: "#E0F2FE", borderColor: "#BAE6FD" }}>
      <div className="flex items-center justify-between mb-2">
        <div className="text-sm font-semibold" style={{ color: "#0C4A6E" }}>
          Payment progress
        </div>
        <span className="text-sm font-bold" style={{ color: "#0C4A6E" }}>{pct}%</span>
      </div>

      <div className="relative h-3 w-full rounded-full overflow-hidden" style={{ background: "#F1F5F9" }}>
        <div
          className="absolute left-0 top-0 h-3"
          style={{ width: `${pct}%`, background: "linear-gradient(90deg,#22C55E,#16A34A)" }}
        />
      </div>

      {/* legend */}
      <div className="mt-3 grid sm:grid-cols-3 gap-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "#22C55E" }} />
          <span className="text-gray-700">Paid</span>
          <span className="font-semibold">{fmtLKR(paid)}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "#06B6D4" }} />
          <span className="text-gray-700">Advance</span>
          <span className="font-medium">{fmtLKR(advance || 0)}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "#F59E0B" }} />
          <span className="text-gray-700">Remaining</span>
          <span className="font-medium">{fmtLKR(remain)}</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Colorful payment cards ---------- */
function PaymentCard({ title, amount, verified, receiptUrl, onPreview, onVerify, onReject }) {
  const isAdvance = title.toLowerCase().includes("advance");
  const tone = isAdvance
    ? { bg: "#ECFEFF", br: "#A5F3FC", text: "#155E75" } // cyan
    : { bg: "#F5F3FF", br: "#DDD6FE", text: "#4C1D95" }; // violet

  const badge = verified
    ? { label: "Verified", cls: "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300" }
    : amount
    ? { label: "Pending", cls: "bg-amber-100 text-amber-800 ring-1 ring-amber-300" }
    : { label: "Not submitted", cls: "bg-slate-100 text-slate-700 ring-1 ring-slate-300" };

  return (
    <div className="rounded-2xl border shadow-sm p-4 relative" style={{ background: tone.bg, borderColor: tone.br }}>
      <span className={`absolute right-4 top-4 px-2 py-0.5 rounded-full text-[11px] font-semibold ${badge.cls}`}>
        {badge.label}
      </span>

      <div className="text-sm font-semibold mb-1" style={{ color: tone.text }}>
        {title} payment
      </div>
      <div className="text-xl font-bold" style={{ color: tone.text }}>
        {amount != null ? fmtLKR(amount) : "—"}
      </div>

      <div className="mt-3 flex flex-wrap gap-2 items-center">
        {receiptUrl ? (
          <>
            <button className="btn btn-xs btn-outline" onClick={() => onPreview(receiptUrl)}>Preview</button>
            <a className="btn btn-xs" href={receiptUrl} target="_blank" rel="noreferrer">Open receipt</a>
          </>
        ) : (
          <span className="text-sm opacity-80" style={{ color: tone.text }}>No receipt uploaded</span>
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

/* ---------- Page ---------- */
export default function SupplierSupplyOrderDetail() {
  const { id } = useParams();
  const [row, setRow] = useState(null);
  const [err, setErr] = useState("");
  const [preview, setPreview] = useState({ open: false, url: "" });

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
    if (!adv?.amount) return { label: "Awaiting advance", tone: "cyan" };
    if (adv?.amount && !adv?.verified) return { label: "Advance pending", tone: "amber" };
    if (!fin?.amount) return { label: "Awaiting final", tone: "indigo" };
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
      <div className="w-full" style={{ background: `linear-gradient(90deg, ${NAVY} 0%, ${NAVY_SOFT} 100%)`, color: "#fff" }}>
        <div className="mx-auto px-6 py-6" style={{ width: "98vw", maxWidth: 1200 }}>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl md:text-3xl font-bold">Supply Order</h1>

              <div
                className="mt-3 rounded-2xl p-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                style={{ background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.28)", backdropFilter: "blur(2px)" }}
              >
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

            <Link className="rounded-lg px-4 py-2 text-sm font-medium shrink-0" style={{ background: "rgba(255,255,255,0.15)" }} to="/supplier/supply-orders">
              Back to list
            </Link>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="mx-auto px-6 py-6" style={{ width: "98vw", maxWidth: 1200 }}>
        {/* Status ribbon */}
{/* Status ribbon */}
<div className="rounded-2xl p-4 mb-5 bg-white border" style={{ borderColor: BORDER }}>
  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
    <Timeline status={row.status} />

    {/* Payment only (no status text/pill) */}
    <div className="flex items-center gap-3">
      <div className="text-sm text-gray-700 flex items-center gap-2">
        Payment: <Pill tone={payBadge.tone}>{payBadge.label}</Pill>
      </div>
    </div>
  </div>
</div>

        {/* Quick facts */}
        <div className="grid md:grid-cols-3 gap-4">
          <SectionCard title="Unit price"><div className="font-medium">{unit != null ? fmtLKR(unit) : "—"}</div></SectionCard>
          <SectionCard title="Total"><div className="font-medium">{total != null ? fmtLKR(total) : "—"}</div></SectionCard>
          <SectionCard title="Terms">
            <div className="font-medium capitalize">{row.paymentMode || "advance"}</div>
            {row.paymentMode === "advance" && <div className="text-xs text-gray-500">{row.advancePercent || 50}% advance</div>}
          </SectionCard>

          <SectionCard title="Need by"><div className="font-medium">{fmtDate(row.needDate)}</div></SectionCard>
          <SectionCard title="Supplier ETA"><div className="font-medium">{fmtDate(row.supplierEtaDate)}</div></SectionCard>
          <SectionCard title="Timestamps">
            <div className="text-sm">Confirmed: <b>{fmtDateTime(row.confirmedAt)}</b></div>
            <div className="text-sm">Delivered: <b>{fmtDateTime(row.deliveredAt)}</b></div>
          </SectionCard>
        </div>

        {/* Progress */}
        <div className="mt-6">
          <PaymentProgress
            total={total || 0}
            advance={row.advancePayment?.amount || 0}
            finalAmt={row.finalPayment?.amount || 0}
          />
        </div>

        {/* Payments */}
        <h2 className="text-lg font-semibold mt-8 mb-3" style={{ color: NAVY }}>Payments</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <PaymentCard
            title="Advance"
            amount={row.advancePayment?.amount}
            verified={!!row.advancePayment?.verified}
            receiptUrl={row.advancePayment?.receipt?.url ? absUrl(row.advancePayment.receipt.url) : null}
            onPreview={(url) => setPreview({ open: true, url })}
            onVerify={() => onVerify("advance", true)}
            onReject={() => onVerify("advance", false)}
          />
          <PaymentCard
            title="Final"
            amount={row.finalPayment?.amount}
            verified={!!row.finalPayment?.verified}
            receiptUrl={row.finalPayment?.receipt?.url ? absUrl(row.finalPayment.receipt.url) : null}
            onPreview={(url) => setPreview({ open: true, url })}
            onVerify={() => onVerify("final", true)}
            onReject={() => onVerify("final", false)}
          />
        </div>

        {/* Note */}
        {row.note && (
          <>
            <h2 className="text-lg font-semibold mt-8 mb-3" style={{ color: NAVY }}>Note</h2>
            <div className="rounded-2xl bg-white border shadow-sm p-4" style={{ borderColor: BORDER }}>{row.note}</div>
          </>
        )}
      </div>

      {/* Receipt preview modal */}
      {preview.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setPreview({ open: false, url: "" })}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[85vh] overflow-hidden border" style={{ borderColor: BORDER }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: BORDER }}>
              <div className="font-semibold">Receipt preview</div>
              <button className="btn btn-ghost btn-xs" onClick={() => setPreview({ open: false, url: "" })}>✕</button>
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
