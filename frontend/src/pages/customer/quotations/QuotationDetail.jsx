// frontend/src/pages/customer/quotations/QuotationDetail.jsx
import { useEffect, useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { fetchQuotation, API_BASE } from "../../../services/api";

/* ===== Brand Palette ===== */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const WHITE = "#FFFFFF";
const TEXT_MUTED = "#64748B";

/* ===== Small helpers ===== */
const fmtMoney = (n) =>
  typeof n === "number" ? `Rs. ${n.toLocaleString("en-LK")}` : "—";

const statusMeta = (s = "") => {
  const map = {
    submitted: { bg: "bg-slate-100", text: "text-slate-700", ring: "ring-slate-300" },
    confirmed: { bg: "bg-blue-50", text: "text-blue-700", ring: "ring-blue-300" },
    designing: { bg: "bg-indigo-50", text: "text-indigo-700", ring: "ring-indigo-300" },
    printing:  { bg: "bg-amber-50", text: "text-amber-700", ring: "ring-amber-300" },
    ready:     { bg: "bg-cyan-50", text: "text-cyan-700", ring: "ring-cyan-300" },
    accepted:  { bg: "bg-emerald-50", text: "text-emerald-700", ring: "ring-emerald-300" },
    completed: { bg: "bg-emerald-50", text: "text-emerald-700", ring: "ring-emerald-300" },
    cancelled: { bg: "bg-rose-50", text: "text-rose-700", ring: "ring-rose-300" },
  };
  return map[s] || map.submitted;
};

const PhoneIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <path strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
      d="M3.5 5.5a2 2 0 0 1 2-2h2.2a1.8 1.8 0 0 1 1.7 1.2l1 2.6a2 2 0 0 1-.5 2.1l-1.1 1.1a14 14 0 0 0 6 6l1.1-1.1a2 2 0 0 1 2.1-.5l2.6 1a1.8 1.8 0 0 1 1.2 1.7V18.5a2 2 0 0 1-2 2h-.6C10.6 20.5 3.5 13.4 3.5 4.1v1.4Z" />
  </svg>
);

const FileIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <path strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
      d="M7 3.5h6.6L19 8.9v11.6a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20.5V5A1.5 1.5 0 0 1 7 3.5Z" />
    <path strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" d="M13.5 3.5V9h5.5" />
  </svg>
);

const InfoIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <circle cx="12" cy="12" r="9" strokeWidth="1.7" />
    <path strokeWidth="1.7" strokeLinecap="round" d="M12 8.2h.01M11 11.5h2V18h-2z" />
  </svg>
);

/* ===== Page ===== */
export default function QuotationDetail() {
  const { id } = useParams();
  const [q, setQ] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const data = await fetchQuotation(id);
        setQ(data);
      } catch (e) {
        console.error(e);
        alert("Failed to load quotation");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const finalPriceDisplay = useMemo(() => {
    return q?.status === "accepted" && typeof q?.finalPrice === "number"
      ? fmtMoney(q.finalPrice)
      : "—";
  }, [q?.status, q?.finalPrice]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (!q) return <div className="p-6">Not found</div>;

  const sm = statusMeta(q.status);

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center text-white font-semibold"
            style={{ backgroundColor: NAVY }}
            aria-hidden
          >
            Q
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-semibold tracking-tight"
                style={{ color: NAVY }}>
              Quotation {q.quotationNo || ""}
            </h1>
            <p className="text-sm" style={{ color: TEXT_MUTED }}>
              Requested for {q.productId?.productName || "—"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ring-1 ${sm.bg} ${sm.text} ${sm.ring}`}>
            {q.status}
          </span>
          <Link
            to="/customer/quotations"
            className="px-3 py-2 rounded-lg text-sm font-medium border hover:shadow-sm"
            style={{ color: NAVY, borderColor: NAVY }}
          >
            ← Back to list
          </Link>
        </div>
      </div>

      {/* Manager Notice / Tips */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="md:col-span-2">
          <NoticeCard
            title={q.managerNote ? "Manager sent a note" : "No manager note yet"}
            tone={q.managerNote ? "info" : "muted"}
            body={
              q.managerNote
                ? q.managerNote
                : "Your quotation is being processed. If you have any changes to quantity, paper, or delivery date, please let us know."
            }
            footer={
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <a href="tel:+94112841251"
                   className="inline-flex items-center gap-2 px-3 py-2 rounded-md border"
                   style={{ color: NAVY, borderColor: NAVY }}>
                  <PhoneIcon className="w-4 h-4" />
                  Call 011 284 1251
                </a>
                <Link
                 to="/support"
                  className="underline underline-offset-4"
                  style={{ color: NAVY }}
                >
                  Need help? Contact support
                </Link>
              </div>
            }
          />
        </div>

        {/* Quick facts card */}
        <div className="rounded-xl p-4 ring-1 bg-white"
             style={{ ringColor: CLOUD }}>
          <div className="text-sm font-semibold mb-2" style={{ color: NAVY }}>
            Quick Facts
          </div>
          <ul className="text-sm space-y-1 text-slate-700">
            <li><strong>Quantity:</strong> {q.quantity ?? "—"}</li>
            <li><strong>Need date:</strong> {q.needDate ? new Date(q.needDate).toLocaleDateString() : "—"}</li>
            <li><strong>Final price:</strong> {finalPriceDisplay}</li>
          </ul>
        </div>
      </div>

      {/* Main grid */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Summary">
          <Item label="Product" value={q.productId?.productName} />
          <Item label="Quantity" value={q.quantity} />
          <Item label="Color Mode" value={q.colorMode} />
          <Item label="Sides" value={q.sides} />
          <Item
            label="Need Date"
            value={q.needDate ? new Date(q.needDate).toLocaleDateString() : "—"}
          />
          <Item
            label="Status"
            value={
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ring-1 ${sm.bg} ${sm.text} ${sm.ring}`}>
                {q.status}
              </span>
            }
          />
          <Item label="Final Price" value={finalPriceDisplay} />
        </Card>

        <Card title="Options">
          <Item
            label="Paper"
            value={
              q.paperTypeId
                ? `${q.paperTypeId.paperType} (Rs. ${q.paperTypeId.paperPrice})`
                : "—"
            }
          />
          <Item label="Size" value={q.sizeId?.size || "—"} />
        </Card>

        <Card title="Notes">
          <div className="text-sm text-slate-800 whitespace-pre-wrap">
            {q.comments || "—"}
          </div>
        </Card>

        <Card title="Design File">
          {q.designFileUrl ? (
            <a
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border hover:shadow-sm text-sm font-medium"
              style={{ color: NAVY, borderColor: NAVY }}
              href={`${API_BASE}${q.designFileUrl}`}
              target="_blank"
              rel="noreferrer"
            >
              <FileIcon className="w-4 h-4" />
              Download / View
            </a>
          ) : (
            <div className="text-sm text-slate-600">No file uploaded</div>
          )}
        </Card>

        <Card title="Manager Reply">
          <Item label="Status" value={q.status} />
          <Item
            label="Manager Note"
            value={
              q.managerNote ? (
                <span className="whitespace-pre-wrap">{q.managerNote}</span>
              ) : (
                "—"
              )
            }
          />
        </Card>
      </div>
    </div>
  );
}

/* ===== Reusable UI ===== */
function Card({ title, children }) {
  return (
    <div className="rounded-xl bg-white p-4 ring-1"
         style={{ ringColor: CLOUD }}>
      <div className="mb-2 flex items-center justify-between">
        <div className="font-semibold" style={{ color: NAVY }}>{title}</div>
      </div>
      {children}
    </div>
  );
}

function Item({ label, value }) {
  return (
    <div className="flex text-sm justify-between py-1.5">
      <div className="text-slate-500">{label}</div>
      <div className="font-medium text-slate-900 text-right ml-3">{value ?? "—"}</div>
    </div>
  );
}

function NoticeCard({ title, body, tone = "info", footer }) {
  const toneMap = {
    info: { bg: "bg-emerald-50", text: "text-emerald-800", ring: "ring-emerald-200" },
    muted: { bg: "bg-slate-50", text: "text-slate-700", ring: "ring-slate-200" },
  };
  const t = toneMap[tone] || toneMap.info;
  return (
    <div className={`rounded-xl p-4 ring-1 ${t.bg} ${t.ring}`}>
      <div className="flex items-start gap-3">
        <div className={`${t.text}`}>
          <InfoIcon className="w-5 h-5 mt-0.5" />
        </div>
        <div className="flex-1">
          <div className={`text-sm font-semibold ${t.text}`}>{title}</div>
          <div className="text-sm mt-1 whitespace-pre-wrap">{body}</div>
          {footer && <div className="mt-3">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
