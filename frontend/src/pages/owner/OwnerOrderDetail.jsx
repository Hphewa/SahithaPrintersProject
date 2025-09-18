// src/pages/owner/OwnerOrderDetail.jsx
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { API_BASE, getOrder, getQuotation } from "../../services/api";

// ---------- small helpers ----------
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

        // ----- load order -----
        const o = await getOrder(id);
        if (!mounted) return;
        setOrder(o);

        // ----- load full quotation if we only got an id/minimal -----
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
    return () => {
      mounted = false;
    };
  }, [id]);

  // ---------- derived fields ----------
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

  const advanceAmount =
    order?.advanceAmount ?? order?.advance_amount ?? null;

  const advanceReceiptPath = firstNonEmpty(
    order?.advanceReceipt?.url,
    order?.advanceReceiptUrl,
    order?.advanceReceiptURL,
    order?.advanceReceipt_path,
    order?.advanceReceiptPath,
    order?.advance_receipt_path,
    order?.advance_receipt_url,
    order?.advanceReceipt
  );
  const advanceReceiptUrl = makeUrl(advanceReceiptPath);

  // ---------- quotation details ----------
  const qNumber =
    quotation?.quotationNo || quotation?.qtnNo || quotation?._id || "-";
  const qQty = quotation?.quantity ?? quotation?.qty ?? "-";
  const qColor = quotation?.colorMode || quotation?.color_mode || "-";
  const qSides = quotation?.sides ?? quotation?.side ?? "-";

  // ✅ NEW: robust paper/size fallbacks (supports both DB shapes)
  const qPaper =
    quotation?.paperTypeId?.paperType || quotation?.paperType || "-";
  const qSize =
    quotation?.sizeId?.size ||
    quotation?.size ||
    quotation?.sizeName ||
    "-";

  const qComments = quotation?.comments || quotation?.notes || "-";
  const qDesignFilePath = firstNonEmpty(
    quotation?.designFile?.url,
    quotation?.designFileUrl,
    quotation?.design_file_url,
    quotation?.designFile,
    quotation?.designFile_path
  );
  const qDesignFileUrl = makeUrl(qDesignFilePath);
  const qPlaced = quotation?.createdAt || quotation?.created_at;

  // ✅ NEW: product name with wide fallbacks
  const qProductName =
    order?.productId?.productName ||
    quotation?.productId?.productName ||
    quotation?.product?.productName ||
    quotation?.product?.name ||
    quotation?.productName ||
    "-";

  // ---------- customer ----------
  const cust = order?.customerId || {};
  const custName = `${cust?.first_name || cust?.name || ""} ${
    cust?.last_name || ""
  }`.trim() || "-";

  // ✅ NEW: also check person_id.email if Customer.email is empty
  const custEmail = cust?.email || cust?.person_id?.email || "-";
  const custPhone = cust?.phone_number || "-";

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold">Order details</h1>
        <Link to="/owner/confirm-orders" className="btn btn-ghost btn-sm">
          ← Back
        </Link>
      </div>

      {err && <div className="alert alert-error mb-4">{err}</div>}
      {loading && <div>Loading…</div>}

      {!loading && order && (
        <>
          {/* -------- Order -------- */}
          <div className="card bg-base-200 mb-4">
            <div className="card-body">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="text-xs opacity-70">Order No</div>
                  <div className="font-mono text-lg">{order.orderNo}</div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs opacity-70">Status</div>
                  <div>
                    <span className="badge">{order.status}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs opacity-70">Need date</div>
                  <div className="flex items-center gap-2">
                    <span>{fmtDate(needDate)}</span>
                    <span
                      className={`badge ${
                        needDateDays.includes("late")
                          ? "badge-error"
                          : needDateDays === "today"
                          ? "badge-warning"
                          : "badge-success"
                      }`}
                    >
                      {needDateDays}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs opacity-70">Total price</div>
                  <div>{totalPrice != null ? `Rs. ${totalPrice}` : "-"}</div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs opacity-70">Delivery mode</div>
                  <div className="capitalize">{deliveryMode}</div>
                </div>

                {String(deliveryMode).toLowerCase() === "delivery" && (
                  <div className="space-y-2 md:col-span-1">
                    <div className="text-xs opacity-70">Delivery address</div>
                    <div className="break-words">{deliveryAddress}</div>
                  </div>
                )}

                {(advanceAmount != null || advanceReceiptUrl) && (
                  <div className="space-y-2 md:col-span-2">
                    <div className="text-xs opacity-70">Advance payment</div>
                    <div className="flex items-center gap-3">
                      <span>
                        {advanceAmount != null ? `Rs. ${advanceAmount}` : "-"}
                      </span>
                      {advanceReceiptUrl && (
                        <a
                          className="btn btn-sm"
                          href={advanceReceiptUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View receipt
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* -------- Customer -------- */}
          <div className="card bg-base-200 mb-4">
            <div className="card-body">
              <div className="text-base font-medium mb-3">Customer</div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <div className="text-xs opacity-70">Name</div>
                  <div>{custName}</div>
                </div>
                <div>
                  <div className="text-xs opacity-70">Email</div>
                  <div className="break-words">{custEmail}</div>
                </div>
                <div>
                  <div className="text-xs opacity-70">Phone</div>
                  <div>{custPhone}</div>
                </div>
              </div>
            </div>
          </div>

          {/* -------- Quotation -------- */}
          <div className="card bg-base-200">
            <div className="card-body">
              <div className="text-base font-medium mb-3">Quotation</div>
              {!quotation && <div>No quotation details available.</div>}
              {quotation && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                    <div>
                      <div className="text-xs opacity-70">Quotation No / ID</div>
                      <div className="font-mono">{qNumber}</div>
                    </div>
                    <div>
                      <div className="text-xs opacity-70">Placed on</div>
                      <div>{fmtDateTime(qPlaced)}</div>
                    </div>
                    <div>
                      <div className="text-xs opacity-70">Need date</div>
                      <div>
                        {fmtDate(quotation.needDate || quotation.need_date)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                    {/* ✅ NEW Product row */}
                    <div>
                      <div className="text-xs opacity-70">Product</div>
                      <div className="break-words">{qProductName}</div>
                    </div>

                    <div>
                      <div className="text-xs opacity-70">Quantity</div>
                      <div>{qQty}</div>
                    </div>
                    <div>
                      <div className="text-xs opacity-70">Color mode</div>
                      <div className="capitalize">{qColor}</div>
                    </div>
                    <div>
                      <div className="text-xs opacity-70">Sides</div>
                      <div>{qSides}</div>
                    </div>

                    {/* ✅ Improved Paper/Size row */}
                    <div>
                      <div className="text-xs opacity-70">Paper / Size</div>
                      <div>
                        {[qPaper, qSize]
                          .filter((v) => v && v !== "-")
                          .join(" / ") || "-"}
                      </div>
                    </div>

                    <div className="md:col-span-2">
                      <div className="text-xs opacity-70">Comments</div>
                      <div className="break-words">{qComments}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-xs opacity-70">Design file</div>
                    {qDesignFileUrl ? (
                      <a
                        className="btn btn-sm"
                        href={qDesignFileUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View / download
                      </a>
                    ) : (
                      <span>-</span>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
