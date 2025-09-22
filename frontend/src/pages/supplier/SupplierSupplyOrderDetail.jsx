// frontend/src/pages/supplier/SupplierSupplyOrderDetail.jsx
import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getMySupplyOrder, supplierVerifySupplyPayment, API_BASE } from "../../services/api";

function formatDate(d) { if (!d) return "-"; try { return new Date(d).toLocaleDateString(); } catch { return "-"; } }
function fmtLKR(n) { return typeof n === "number" && isFinite(n) ? new Intl.NumberFormat("en-LK",{style:"currency",currency:"LKR"}).format(n) : "-"; }
const absUrl = (u) => !u ? null : (new URL(u, API_BASE).href);

const NAVY = "#0B2A6B";
const BG   = "#F3F5F8";

function Pill({ tone="gray", children }) {
  const map = {
    gray:  "bg-gray-100 text-gray-700 ring-1 ring-gray-200",
    amber: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    blue:  "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
    green: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    red:   "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  };
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${map[tone]}`}>{children}</span>;
}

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
    if (!row) return { label: "-", tone: "gray" };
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
    const msg = ok
      ? `Verify ${label} payment?`
      : `Reject ${label} payment? (marks as not-verified)`;
    if (!window.confirm(msg)) return;
    await supplierVerifySupplyPayment(id, kind, ok);
    await load();
  }

  if (err)   return <div className="max-w-6xl mx-auto p-4 text-red-600">{err}</div>;
  if (!row)  return <div className="max-w-6xl mx-auto p-4">Loading…</div>;

  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      <div className="max-w-6xl mx-auto p-4 md:p-6">
        {/* title + back */}
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl md:text-3xl font-bold" style={{ color: NAVY }}>Supply Order</h1>
          <Link className="btn btn-ghost" to="/supplier/supply-orders">Back to list</Link>
        </div>

        {/* status ribbon */}
        <div className="rounded-2xl bg-white border shadow-sm p-4 md:p-5 mb-6">
          <div className="flex flex-wrap items-center gap-3">
            <Pill tone={
              row.status === "pending" ? "amber"
              : row.status === "confirmed" ? "blue"
              : row.status === "delivered" ? "green"
              : row.status === "cancelled" ? "red"
              : "gray"
            }>
              {row.status}
            </Pill>

            <div className="text-sm text-gray-600">
              Payment: <Pill tone={payBadge.tone}>{payBadge.label}</Pill>
            </div>

            <div className="ml-auto text-sm text-gray-600">
              Order ID: <span className="font-mono">{row._id}</span>
            </div>
          </div>

          {/* tiny progress */}
          <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs text-gray-600">
            {["requested","confirmed","delivered","received"].map((step) => {
              const active =
                (step === "requested") ||
                (step === "confirmed" && ["confirmed","delivered","received"].includes(row.status)) ||
                (step === "delivered" && ["delivered","received"].includes(row.status)) ||
                (step === "received"  && row.status === "received");
              return (
                <div key={step} className={`rounded-xl px-3 py-2 ${active? "bg-blue-50 border border-blue-200" : "bg-gray-50 border"}`}>
                  {step}
                </div>
              );
            })}
          </div>
        </div>

        {/* key facts */}
        <div className="grid md:grid-cols-3 gap-4">
          <Card title="Material">
            <div className="font-medium">{row.material?.name || "-"}</div>
            <div className="text-xs text-gray-500 mt-0.5">{row.material?.materialId} • {row.material?.category}</div>
          </Card>
          <Card title="Supplier">
            <div className="font-medium">{row.supplier?.name || "-"}</div>
            <div className="text-xs text-gray-500 mt-0.5">{row.supplier?.company_name || "-"}</div>
          </Card>
          <Card title="Ordered by"><div className="font-medium">{row.orderedBy?.usermail || "-"}</div></Card>

          <Card title="Quantity"><div className="font-medium">{row.quantity}</div></Card>
          <Card title="Need by"><div className="font-medium">{formatDate(row.needDate)}</div></Card>
          <Card title="Supplier ETA">
            <div className="font-medium">{formatDate(row.supplierEtaDate)}</div>
            {row.supplierEtaUpdatedAt && <div className="text-xs text-gray-500">Updated {formatDate(row.supplierEtaUpdatedAt)}</div>}
          </Card>

          <Card title="Unit price"><div className="font-medium">{unit != null ? fmtLKR(unit) : "-"}</div></Card>
          <Card title="Total"><div className="font-medium">{total != null ? fmtLKR(total) : "-"}</div></Card>
          <Card title="Payment mode">
            <div className="font-medium capitalize">{row.paymentMode || "advance"}</div>
            {row.paymentMode === "advance" && <div className="text-xs text-gray-500">{row.advancePercent || 50}% advance</div>}
          </Card>
        </div>

        {/* payments */}
        <h2 className="text-lg font-semibold mt-8 mb-3" style={{ color: NAVY }}>Payments</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <PaymentCard
            title="Advance"
            amount={row.advancePayment?.amount}
            verified={!!row.advancePayment?.verified}
            receiptUrl={row.advancePayment?.receipt?.url}
            onPreview={(url) => setPreview({ open: true, url })}
            onVerify={() => onVerify("advance", true)}
            onReject={() => onVerify("advance", false)}
          />
          <PaymentCard
            title="Final"
            amount={row.finalPayment?.amount}
            verified={!!row.finalPayment?.verified}
            receiptUrl={row.finalPayment?.receipt?.url}
            onPreview={(url) => setPreview({ open: true, url })}
            onVerify={() => onVerify("final", true)}
            onReject={() => onVerify("final", false)}
          />
        </div>

        {/* notes */}
        {row.note && (
          <>
            <h2 className="text-lg font-semibold mt-8 mb-3" style={{ color: NAVY }}>Note</h2>
            <div className="rounded-2xl bg-white border shadow-sm p-4">{row.note}</div>
          </>
        )}
      </div>

      {/* receipt preview modal */}
      {preview.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setPreview({ open:false, url:"" })}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[85vh] overflow-hidden" onClick={(e)=>e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <div className="font-semibold">Receipt preview</div>
              <button className="btn btn-ghost btn-xs" onClick={() => setPreview({ open:false, url:"" })}>✕</button>
            </div>
            <div className="p-4 overflow-auto">
              {/\.(pdf)(\?|$)/i.test(preview.url)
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

/* ───────── subcomponents ───────── */
function Card({ title, children }) {
  return (
    <div className="rounded-2xl bg-white border shadow-sm p-4">
      <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">{title}</div>
      {children}
    </div>
  );
}

function PaymentCard({ title, amount, verified, receiptUrl, onPreview, onVerify, onReject }) {
  return (
    <div className="rounded-2xl bg-white border shadow-sm p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="text-sm text-gray-600">{title} payment</div>
        {verified ? <Pill tone="green">Verified</Pill>
          : amount ? <Pill tone="amber">Pending</Pill>
          : <Pill tone="gray">Not submitted</Pill>}
      </div>

      <div className="text-lg font-semibold">{amount != null ? fmtLKR(amount) : "—"}</div>

      <div className="mt-2 flex flex-wrap gap-2 items-center">
        {receiptUrl && (
          <>
            <button className="btn btn-xs btn-outline" onClick={() => onPreview(receiptUrl)}>Preview</button>
            <a className="btn btn-xs" href={absUrl(receiptUrl)} target="_blank" rel="noreferrer">Open receipt</a>
          </>
        )}

        {/* verify / reject only when there is an amount and not yet verified */}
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
