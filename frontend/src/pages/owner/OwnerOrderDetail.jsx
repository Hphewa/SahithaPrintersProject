// src/pages/owner/OwnerOrderDetail.jsx
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { API_BASE, getOrder, getQuotation } from "../../services/api";

/* ------- palette ------- */
const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";

/* ------- small helpers ------- */
function fmtDate(d) {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "-" : x.toLocaleDateString();
}
function fmtDateTime(d) {
  if (!d) return "-";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? "-" : x.toLocaleString();
}
function firstNonEmpty(...vals) {
  return vals.find((v) => v !== undefined && v !== null && v !== "") ?? null;
}
function daysLeftLabel(d) {
  if (!d) return "-";
  const target = new Date(d);
  if (Number.isNaN(target.getTime())) return "-";
  const today = new Date();
  target.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const ms = target - today;
  const days = Math.round(ms / (1000 * 60 * 60 * 24));
  if (days === 0) return "today";
  if (days > 0) return `in ${days} day${days === 1 ? "" : "s"}`;
  const late = Math.abs(days);
  return `${late} day${late === 1 ? "" : "s"} late`;
}
function makeUrl(u) {
  if (!u) return null;
  const s = String(u);
  if (/^https?:\/\//i.test(s)) return s;
  return `${API_BASE}${s.startsWith("/") ? "" : "/"}${s}`;
}
function fileNameFromPath(p) {
  if (!p) return "";
  const s = String(p);
  const idx = s.lastIndexOf("/");
  return idx >= 0 ? s.slice(idx + 1) : s;
}

/* ------- component ------- */
export default function OwnerOrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [quotation, setQuotation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setErr("");
        setLoading(true);

        const o = await getOrder(id);
        if (!mounted) return;
        setOrder(o);

        const qRef = o?.quotation || o?.quotationId;
        if (!qRef) {
          setQuotation(null);
        } else if (typeof qRef === "string") {
          setQuotation(await getQuotation(qRef));
        } else if (qRef?._id && Object.keys(qRef).length <= 3) {
          setQuotation(await getQuotation(qRef._id));
        } else {
          setQuotation(qRef);
        }
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [id]);

  /* ------- derived ------- */
  const needDate = firstNonEmpty(
    order?.needDate,
    order?.need_date,
    quotation?.needDate,
    quotation?.need_date
  );
  const needDateDays = daysLeftLabel(needDate);

  const totalPrice = firstNonEmpty(
    order?.totalPrice,
    order?.finalPrice,
    order?.price,
    quotation?.finalPrice,
    quotation?.totalPrice
  );

  const deliveryMode = order?.deliveryMode || order?.delivery_mode || "-";
  const deliveryAddress =
    order?.deliveryAddress || order?.delivery_address || "-";

  const advanceAmount = order?.advanceAmount ?? order?.advance_amount ?? null;

  // try many shapes for a design file (string, object with url, array)
  const rawDesign =
    firstNonEmpty(
      quotation?.designFile?.url,
      quotation?.designFileUrl,
      quotation?.design_file_url,
      quotation?.designFile_path,
      quotation?.designFile,
      quotation?.designFiles?.[0]?.url,
      quotation?.designFiles?.[0],
      order?.designFile?.url,
      order?.designFileUrl,
      order?.design_file_url,
      order?.designFile_path,
      order?.designFile
    ) || null;

  const qDesignFileUrl = makeUrl(rawDesign);
  const qDesignFileName = fileNameFromPath(rawDesign);

  // quotation details
  const qNumber =
    quotation?.quotationNo || quotation?.qtnNo || quotation?._id || "-";
  const qQty = quotation?.quantity ?? quotation?.qty ?? "-";
  const qColor = quotation?.colorMode || quotation?.color_mode || "-";
  const qSides = quotation?.sides ?? quotation?.side ?? "-";
  const qPaper =
    quotation?.paperTypeId?.paperType || quotation?.paperType || "-";
  const qSize =
    quotation?.sizeId?.size || quotation?.size || quotation?.sizeName || "-";
  const qPlaced = quotation?.createdAt || quotation?.created_at;

  const qProductName =
    order?.productId?.productName ||
    quotation?.productId?.productName ||
    quotation?.product?.productName ||
    quotation?.product?.name ||
    quotation?.productName ||
    "-";

  // customer (email row removed by request)
  const cust = order?.customerId || {};
  const custName =
    `${cust?.first_name || cust?.name || ""} ${cust?.last_name || ""}`.trim() ||
    "-";
  const custPhone = cust?.phone_number || "-";

  /* ------- UI helpers ------- */
  const Card = ({ title, children, className = "" }) => (
    <div
      className={`rounded-2xl bg-white shadow-sm ${className}`}
      style={{ border: `1px solid ${SOFT}` }}
    >
      <div className="p-5">
        {title && (
          <div className="mb-3 text-base font-medium" style={{ color: NAVY }}>
            {title}
          </div>
        )}
        {children}
      </div>
    </div>
  );

  const Badge = ({ children }) => (
    <span
      className="px-3 py-1 rounded-full text-xs font-medium"
      style={{ background: SOFT, color: NAVY, border: `1px solid ${SOFT}` }}
    >
      {children}
    </span>
  );

  const Label = ({ children }) => (
    <div className="text-xs" style={{ color: NAVY, opacity: 0.7 }}>
      {children}
    </div>
  );

  return (
    <div className="min-h-screen" style={{ background: SOFT }}>
      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* header */}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl md:text-2xl font-semibold" style={{ color: NAVY }}>
            Order details
          </h1>
          <Link
            to="/owner/confirm-orders"
            className="btn btn-sm"
            style={{ color: NAVY, background: "white", borderColor: NAVY }}
          >
            ← Back
          </Link>
        </div>

        {/* error / loading */}
        {err && (
          <div
            className="mb-4 rounded-lg px-4 py-3"
            style={{ background: SOFT, color: NAVY, border: `1px solid ${NAVY}` }}
          >
            {err}
          </div>
        )}
        {loading && <div style={{ color: NAVY }}>Loading…</div>}

        {!loading && order && (
          <>
            {/* ----- Order ----- */}
            <Card>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label>Order No</Label>
                  <div className="font-mono text-lg">{order.orderNo}</div>
                </div>

                <div>
                  <Label>Status</Label>
                  <div><Badge>{order.status}</Badge></div>
                </div>

                <div>
                  <Label>Need date</Label>
                  <div className="flex items-center gap-2">
                    <span>{fmtDate(needDate)}</span>
                    {needDateDays !== "-" && <Badge>{needDateDays}</Badge>}
                  </div>
                </div>

                <div>
                  <Label>Total price</Label>
                  <div>{totalPrice != null ? `Rs. ${totalPrice}` : "-"}</div>
                </div>

                <div>
                  <Label>Delivery mode</Label>
                  <div className="capitalize">{deliveryMode}</div>
                </div>

                {String(deliveryMode).toLowerCase() === "delivery" && (
                  <div>
                    <Label>Delivery address</Label>
                    <div className="break-words">{deliveryAddress}</div>
                  </div>
                )}

                {(advanceAmount != null || qDesignFileUrl) && (
                  <div className="md:col-span-2">
                    <Label>Advance payment</Label>
                    <div className="flex items-center gap-3 mt-1">
                      <span>{advanceAmount != null ? `Rs. ${advanceAmount}` : "-"}</span>
                    </div>
                  </div>
                )}
              </div>
            </Card>

            {/* ----- Customer (email removed) ----- */}
            <Card title="Customer" className="mt-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <Label>Name</Label>
                  <div>{custName}</div>
                </div>
                <div>
                  <Label>Phone</Label>
                  <div>{custPhone}</div>
                </div>
                <div />
              </div>
            </Card>

            {/* ----- Quotation (comments removed) ----- */}
            <Card title="Quotation" className="mt-5">
              {!quotation && <div>No quotation details available.</div>}
              {quotation && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-4">
                    <div>
                      <Label>Quotation No / ID</Label>
                      <div className="font-mono">{qNumber}</div>
                    </div>
                    <div>
                      <Label>Placed on</Label>
                      <div>{fmtDateTime(qPlaced)}</div>
                    </div>
                    <div>
                      <Label>Need date</Label>
                      <div>{fmtDate(quotation.needDate || quotation.need_date)}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-4">
                    <div>
                      <Label>Product</Label>
                      <div className="break-words">{qProductName}</div>
                    </div>
                    <div>
                      <Label>Quantity</Label>
                      <div>{qQty}</div>
                    </div>
                    <div>
                      <Label>Color mode</Label>
                      <div className="capitalize">{qColor}</div>
                    </div>
                    <div>
                      <Label>Sides</Label>
                      <div>{qSides}</div>
                    </div>
                    <div>
                      <Label>Paper / Size</Label>
                      <div>
                        {[qPaper, qSize].filter((v) => v && v !== "-").join(" / ") || "-"}
                      </div>
                    </div>
                    <div />
                  </div>

                  <div className="flex items-center gap-3">
                    <Label>Design file</Label>
                    {qDesignFileUrl ? (
                      <a
                        className="btn btn-sm text-white"
                        style={{ background: NAVY, borderColor: NAVY }}
                        href={qDesignFileUrl}
                        target="_blank"
                        rel="noreferrer"
                        title={qDesignFileName || "Download"}
                      >
                        {qDesignFileName || "View / download"}
                      </a>
                    ) : (
                      <span>-</span>
                    )}
                  </div>
                </>
              )}
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
