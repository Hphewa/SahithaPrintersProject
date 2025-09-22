// frontend/src/pages/orderManager/quotations/OMQuotationDetail.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  getQuotation,
  fetchProduct,
  updateQuotationByManager,
  API_BASE,
} from "../../../services/api";

/* ---- theme ---- */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";

/* ---- helpers (unchanged logic) ---- */
const rs = (n) => `Rs. ${Number(n || 0).toLocaleString()}`;
const isImageUrl = (u) => /\.(png|jpe?g)$/i.test(u || "");
const sid = (v) => (v == null ? "" : String(v)); // ← normalize any id to string

export default function OMQuotationDetail() {
  const { id } = useParams();
  const nav = useNavigate();

  const [q, setQ] = useState(null);
  const [loading, setLoading] = useState(true);

  // product options
  const [papers, setPapers] = useState([]);
  const [sizes, setSizes] = useState([]);

  // manager-editable choices
  const [mPaperTypeId, setMPaperTypeId] = useState("");
  const [mSizeId, setMSizeId] = useState("");
  const [mColorMode, setMColorMode] = useState("");
  const [mSides, setMSides] = useState("");

  // lock-by-customer flags (customer already provided -> manager read-only)
  const [lockPaperFromCustomer, setLockPaperFromCustomer] = useState(false);
  const [lockSizeFromCustomer, setLockSizeFromCustomer] = useState(false);
  const [lockColorFromCustomer, setLockColorFromCustomer] = useState(false);
  const [lockSidesFromCustomer, setLockSidesFromCustomer] = useState(false);

  // pricing inputs
  const [paperSheets, setPaperSheets] = useState(0);
  const [extraCost, setExtraCost] = useState(0);

  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  // status locks (ACCEPTED or REJECTED are both final & read-only)
  const [lockedByAccepted, setLockedByAccepted] = useState(false);
  const [lockedByRejection, setLockedByRejection] = useState(false);
  const lockedByStatus = lockedByAccepted || lockedByRejection;

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const resp = await getQuotation(id);
        const data = resp?.data ?? resp;
        setQ(data);

        const { papers = [], sizes = [] } = await fetchProduct(
          data.productId?._id || data.productId
        );
        setPapers(papers);
        setSizes(sizes);

        // initial selections — force everything to string ids
        setMPaperTypeId(sid(data.paperTypeId?._id || data.paperTypeId));
        setMSizeId(sid(data.sizeId?._id || data.sizeId));
        setMColorMode(sid(data.colorMode));
        setMSides(sid(data.sides));
        setNote(data?.managerNote || "");

        setPaperSheets(Number(data?.paperSheets ?? 0));
        setExtraCost(Number(data?.extraCost ?? 0));

        // lock fields the customer already provided
        setLockPaperFromCustomer(!!data?.paperTypeId);
        setLockSizeFromCustomer(!!data?.sizeId);
        setLockColorFromCustomer(!!data?.colorMode);
        setLockSidesFromCustomer(!!data?.sides);

        const st = (data?.status || "pending").toLowerCase();
        setLockedByAccepted(st === "accepted");
        setLockedByRejection(st === "rejected");
      } catch (e) {
        console.error(e);
        alert("Failed to load quotation");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const selectedPaper = useMemo(
    () => papers.find((p) => sid(p._id) === sid(mPaperTypeId)),
    [papers, mPaperTypeId]
  );

  const calc = useMemo(() => {
    if (!q)
      return {
        artwork: 0,
        machine: 0,
        plate: 0,
        productAdd: 0,
        paper: 0,
        total: 0,
        hints: {},
      };

    const product = q.productId || {};
    const colorMode = mColorMode || "OneColor";
    const colorFactor =
      colorMode === "TwoColor" ? 2 : colorMode === "FourColor" ? 3 : 1;

    const artwork = Number(product.artworkCost || 0);
    const machineU = Number(product.machineCost || 0);
    const plateU = Number(product.plateCost || 0);
    const prodBase = Number(product.additionalCost || 0);

    const machine = machineU * colorFactor;
    const plate = plateU * colorFactor;
    const productAdd = prodBase + Number(extraCost || 0);

    const paperU = Number(selectedPaper?.paperPrice || 0);
    const paperCost = paperU * Number(paperSheets || 0);

    const total = artwork + machine + plate + productAdd + paperCost;

    const hints = {
      machine: `${rs(machineU)} × color×${colorFactor} = ${rs(machine)}`,
      plate: `${rs(plateU)} × color×${colorFactor} = ${rs(plate)}`,
      productAdd: `${rs(prodBase)} + ${rs(extraCost || 0)} = ${rs(productAdd)}`,
      paper: `${rs(paperU)} × ${paperSheets || 0} = ${rs(paperCost)}`,
    };

    return { artwork, machine, plate, productAdd, paper: paperCost, total, hints };
  }, [q, mColorMode, selectedPaper, paperSheets, extraCost]);

  // ✅ Treat customer-locked fields as satisfied; coerce ids to strings
  const missing = useMemo(() => {
    const needPaper =
      papers.length > 0 && !(lockPaperFromCustomer || sid(mPaperTypeId));
    const needSize =
      sizes.length > 0 && !(lockSizeFromCustomer || sid(mSizeId));
    const needColor = !(lockColorFromCustomer || sid(mColorMode));
    const needSides = !(lockSidesFromCustomer || sid(mSides));
    return { needPaper, needSize, needColor, needSides };
  }, [
    papers,
    sizes,
    mPaperTypeId,
    mSizeId,
    mColorMode,
    mSides,
    lockPaperFromCustomer,
    lockSizeFromCustomer,
    lockColorFromCustomer,
    lockSidesFromCustomer,
  ]);

  function validate({ requireSheets = false } = {}) {
    const next = {};
    if (missing.needPaper) next.paperTypeId = "Select a paper type.";
    if (missing.needSize) next.sizeId = "Select a size.";
    if (missing.needColor) next.colorMode = "Select a color mode.";
    if (missing.needSides) next.sides = "Select single/double.";

    if (requireSheets) {
      const n = Number(paperSheets);
      if (!Number.isFinite(n) || n <= 0)
        next.paperSheets = "Enter paper sheets (must be > 0).";
    }
    if (calc.total < 0) next.total = "Total cannot be negative.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function onSave(nextStatus) {
    if (!q) return;

    const currentStatus = String(q?.status || "pending").toLowerCase();
    const isPending = currentStatus === "pending";

    // Only pending can be modified or re-statused.
    if (!isPending) {
      alert(
        currentStatus === "accepted"
          ? "This quotation has been ACCEPTED and cannot be modified or re-opened."
          : "This quotation has been REJECTED and cannot be modified or re-opened."
      );
      return;
    }

    const action =
      nextStatus === "accepted"
        ? "accepted"
        : nextStatus === "rejected"
        ? "rejected"
        : "save";

    // Accept requires all required fields + sheets; Manager Note OPTIONAL
    if (action === "accepted" && !validate({ requireSheets: true })) {
      alert("Please complete all required options and enter paper sheets (> 0).");
      return;
    }

    // Reject requires Manager Note + confirmation
    if (action === "rejected") {
      const trimmed = (note || "").trim();
      if (!trimmed) {
        alert("Please enter a Manager Note before rejecting.");
        return;
      }
    }

    const confirmMsg =
      action === "accepted"
        ? "Mark this quotation as ACCEPTED and publish the final price? This action is final and you cannot modify or change status afterwards."
        : action === "rejected"
        ? "Are you sure you want to REJECT this? You can't modify it again if you select the rejected button."
        : "Save changes (status will remain pending)?";

    if (!window.confirm(confirmMsg)) return;

    try {
      setSaving(true);
      const payload = {
        paperTypeId: sid(mPaperTypeId),
        sizeId: sid(mSizeId),
        colorMode: sid(mColorMode),
        sides: sid(mSides),
        managerNote: note,
        paperSheets: Number(paperSheets || 0),
        extraCost: Number(extraCost || 0),
      };
      if (nextStatus) payload.status = nextStatus;
      if (action === "accepted") payload.finalPrice = Math.round(calc.total);

      await updateQuotationByManager(q._id, payload);

      const newStatus = nextStatus || q?.status || "pending";
      setQ((old) => ({
        ...old,
        status: newStatus,
        finalPrice: action === "accepted" ? Math.round(calc.total) : old?.finalPrice,
      }));

      if (action === "accepted") {
        setLockedByAccepted(true);
        nav("/order-manager/quotations");
        return;
      }
      if (action === "rejected") {
        setLockedByRejection(true);
        nav("/order-manager/quotations");
        return;
      }

      nav("/order-manager/quotations");
    } catch (e) {
      alert(e?.response?.data?.message || "Failed to save quotation");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="p-6">Loading…</div>;
  if (!q) return <div className="p-6">Not found</div>;

  const customerDisplay = (() => {
    const c = q.customerId;
    if (!c) return "—";
    if (typeof c === "string") return c;
    const name =
      (c.first_name && c.last_name && `${c.first_name} ${c.last_name}`) ||
      c.first_name ||
      c.last_name ||
      c.name;
    return name || c.email || c.phone_number || c._id || "—";
  })();

  const hasMissing = Object.values(missing).some(Boolean);
  const statusLower = String(q?.status || "pending").toLowerCase();
  const isPending = statusLower === "pending";
  const isAccepted = statusLower === "accepted";
  const isRejected = statusLower === "rejected";

  const isAcceptDisabled =
    !isPending || saving || Object.values(missing).some(Boolean) || Number(paperSheets) <= 0;

  return (
    <div
      className="min-h-[70vh] p-6"
      style={{ background: CLOUD, "--navy": NAVY }}
    >
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold" style={{ color: NAVY }}>
              Price Quotation {q.quotationNo || ""}
            </h1>
            <StatusBadge status={q.status} />
          </div>
          <Link
            className="text-[color:var(--navy)] hover:opacity-80 text-sm"
            to="/order-manager/quotations"
          >
            ← Back to list
          </Link>
        </div>

        {/* Final-state banners */}
        {isAccepted && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 p-4">
            <div className="font-medium">This quotation is accepted.</div>
            <div className="text-sm">It cannot be modified or re-opened.</div>
          </div>
        )}
        {isRejected && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 text-rose-800 p-4">
            <div className="font-medium">This quotation is rejected.</div>
            <div className="text-sm">It cannot be modified or re-opened.</div>
          </div>
        )}

        {/* Missing checklist (only show while pending) */}
        {isPending && hasMissing && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 text-amber-800 p-4">
            <div className="font-medium mb-1">Complete before accepting/pricing:</div>
            <div className="flex flex-wrap gap-2">
              {missing.needPaper && <Tag>Paper type</Tag>}
              {missing.needSize && <Tag>Size</Tag>}
              {missing.needColor && <Tag>Color mode</Tag>}
              {missing.needSides && <Tag>Sides</Tag>}
            </div>
          </div>
        )}

        {/* Request + Status */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card title="Request">
            <Item label="Customer Name" value={customerDisplay} />
            <Item label="Product Name" value={q.productId?.productName} />
            <Item label="Quantity" value={q.quantity} />
            <Item
              label="Need date"
              value={q.needDate ? new Date(q.needDate).toLocaleDateString() : "—"}
            />
            <Item label="Customer comments" value={q.comments || "—"} />

            <Item
              label="Design file"
              value={
                q.designFileUrl ? (
                  <div className="flex items-center gap-3">
                    <a
                      href={`${API_BASE}${q.designFileUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[color:var(--navy)] hover:opacity-80"
                    >
                      View / Download
                    </a>
                    {isImageUrl(q.designFileUrl) && (
                      <a
                        href={`${API_BASE}${q.designFileUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open full size"
                      >
                        <img
                          src={`${API_BASE}${q.designFileUrl}`}
                          alt="Design preview"
                          className="h-16 w-16 object-cover rounded-lg border"
                        />
                      </a>
                    )}
                  </div>
                ) : (
                  "—"
                )
              }
            />
          </Card>

          <Card title="Current Status">
            <div className="text-sm text-gray-600">Status</div>
            <div className="mt-1">
              <StatusBadge status={q.status} />
            </div>

            <div className="mt-4">
              <label className="text-sm text-gray-600">Manager note</label>
              <textarea
                className="w-full border rounded-md p-2 mt-1"
                rows={4}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Any details about cost breakdown, deadlines, etc."
                disabled={!isPending}
              />
            </div>

            <div className="mt-3 text-sm text-gray-600">
              Previous final price: {q.finalPrice != null ? rs(q.finalPrice) : "—"}
            </div>
          </Card>
        </div>

        {/* Options */}
        <Card title="Options (manager can edit)">
          <div className="grid gap-4 md:grid-cols-2">
            <Labeled
              label={
                <LabelWithError
                  text={`Paper type${lockPaperFromCustomer ? " (customer selected)" : ""}`}
                  error={errors.paperTypeId}
                  optional={papers.length === 0}
                />
              }
              value={
                <select
                  className={`w-full border rounded-md p-2 ${
                    errors.paperTypeId ? "border-red-400" : ""
                  }`}
                  value={sid(mPaperTypeId)}
                  onChange={(e) => setMPaperTypeId(sid(e.target.value))}
                  disabled={!isPending || lockPaperFromCustomer || !papers.length}
                >
                  <option value="">
                    {papers.length ? "(select…)" : "— no paper options —"}
                  </option>
                  {papers.map((p) => (
                    <option key={sid(p._id)} value={sid(p._id)}>
                      {p.paperType} {p.paperPrice ? `(Rs. ${p.paperPrice})` : ""}
                    </option>
                  ))}
                </select>
              }
            />

            <Labeled
              label={
                <LabelWithError
                  text={`Size${lockSizeFromCustomer ? " (customer selected)" : ""}`}
                  error={errors.sizeId}
                  optional={sizes.length === 0}
                />
              }
              value={
                <select
                  className={`w-full border rounded-md p-2 ${
                    errors.sizeId ? "border-red-400" : ""
                  }`}
                  value={sid(mSizeId)}
                  onChange={(e) => setMSizeId(sid(e.target.value))}
                  disabled={!isPending || lockSizeFromCustomer || !sizes.length}
                >
                  <option value="">
                    {sizes.length ? "(select…)" : "— no size options —"}
                  </option>
                  {sizes.map((s) => (
                    <option key={sid(s._id)} value={sid(s._id)}>
                      {s.size}
                    </option>
                  ))}
                </select>
              }
            />

            <Labeled
              label={
                <LabelWithError
                  text={`Color mode${lockColorFromCustomer ? " (customer selected)" : ""}`}
                  error={errors.colorMode}
                />
              }
              value={
                <select
                  className={`w-full border rounded-md p-2 ${
                    errors.colorMode ? "border-red-400" : ""
                  }`}
                  value={sid(mColorMode)}
                  onChange={(e) => setMColorMode(sid(e.target.value))}
                  disabled={!isPending || lockColorFromCustomer}
                >
                  <option value="">(select…)</option>
                  <option>OneColor</option>
                  <option>TwoColor</option>
                  <option>FourColor</option>
                </select>
              }
            />

            <Labeled
              label={
                <LabelWithError
                  text={`Sides${lockSidesFromCustomer ? " (customer selected)" : ""}`}
                  error={errors.sides}
                />
              }
              value={
                <select
                  className={`w-full border rounded-md p-2 ${
                    errors.sides ? "border-red-400" : ""
                  }`}
                  value={sid(mSides)}
                  onChange={(e) => setMSides(sid(e.target.value))}
                  disabled={!isPending || lockSidesFromCustomer}
                >
                  <option value="">(select…)</option>
                  <option>single</option>
                  <option>double</option>
                </select>
              }
            />
          </div>
        </Card>

        {/* Generator */}
        <Card title="Quotation Generator">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Inputs */}
            <div className="rounded-xl border border-gray-200 bg-white">
              <div className="p-3 font-medium border-b">Inputs</div>
              <div className="p-3 space-y-3">
                <Labeled
                  label={`Paper sheets (unit price ${rs(
                    selectedPaper?.paperPrice || 0
                  )})`}
                  value={
                    <>
                      <input
                        className={`w-full border rounded-md p-2 ${
                          errors.paperSheets ? "border-red-400" : ""
                        }`}
                        type="number"
                        min={0}
                        value={paperSheets}
                        onChange={(e) => setPaperSheets(Number(e.target.value))}
                        placeholder="Enter sheet count"
                        disabled={!isPending}
                      />
                      {errors.paperSheets && (
                        <div className="text-xs text-red-600 mt-1">
                          {errors.paperSheets}
                        </div>
                      )}
                    </>
                  }
                />

                <Labeled
                  label="Additional cost (finishing, delivery, etc.)"
                  value={
                    <input
                      className="w-full border rounded-md p-2"
                      type="number"
                      min={0}
                      value={extraCost}
                      onChange={(e) => setExtraCost(Number(e.target.value))}
                      placeholder="0"
                      disabled={!isPending}
                    />
                  }
                />

                <div className="text-xs text-gray-500">
                  * Machine & plate costs are multiplied by color mode:
                  OneColor ×1, TwoColor ×2, FourColor ×3.
                </div>
              </div>
            </div>

            {/* Breakdown */}
            <div className="rounded-xl border border-gray-200 bg-white">
              <div className="p-3 font-medium border-b">Breakdown</div>
              <div className="p-3">
                <Break label="Artwork" value={calc.artwork} />
                <Break
                  label="Machine (color adj.)"
                  value={calc.machine}
                  hint={calc.hints.machine}
                />
                <Break
                  label="Plate (color adj.)"
                  value={calc.plate}
                  hint={calc.hints.plate}
                />
                <Break
                  label="Product additional (base + entered)"
                  value={calc.productAdd}
                  hint={calc.hints.productAdd}
                />
                <Break label="Paper" value={calc.paper} hint={calc.hints.paper} />
                <div className="h-px my-2 bg-gray-200" />
                <Break label="TOTAL" value={calc.total} bold />
                {errors.total && (
                  <div className="text-xs text-red-600 mt-1">{errors.total}</div>
                )}
              </div>
            </div>
          </div>

          {/* Sticky action bar */}
          <div className="sticky bottom-0 mt-4 border rounded-xl bg-white shadow-sm p-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm">
              <span className="text-gray-600 mr-2">Calculated total:</span>
              <span className="text-lg font-semibold" style={{ color: NAVY }}>
                {rs(calc.total)}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {/* Buttons are enabled only in PENDING */}
              <button
                className="px-4 py-2 rounded-md text-white hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: NAVY }}
                disabled={!isPending || saving}
                onClick={() => onSave()} // keep "pending"
                title={!isPending ? "This quotation is final and cannot be modified." : ""}
              >
                {saving ? "Saving…" : "Save (status: pending)"}
              </button>

              <button
                className={`px-4 py-2 rounded-md ${
                  isAcceptDisabled
                    ? "text-gray-600 border border-gray-200 cursor-not-allowed"
                    : "text-white hover:bg-emerald-700"
                }`}
                style={{ backgroundColor: isAcceptDisabled ? CLOUD : "#059669" }}
                disabled={isAcceptDisabled}
                title={
                  !isPending
                    ? "This quotation is final and cannot be accepted."
                    : Object.values(missing).some(Boolean)
                    ? "Complete required options first"
                    : Number(paperSheets) <= 0
                    ? "Enter paper sheets (> 0) to accept"
                    : ""
                }
                onClick={() => onSave("accepted")}
              >
                Mark Accepted
              </button>

              <button
                className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                disabled={!isPending || saving}
                onClick={() => onSave("rejected")}
                title={
                  !isPending
                    ? "This quotation is final and cannot be rejected."
                    : "Requires a Manager Note and is irreversible."
                }
              >
                Mark Rejected
              </button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ===== presentational atoms ===== */

function Card({ title, children }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="px-4 py-3 border-b">
        <div className="font-semibold" style={{ color: NAVY }}>
          {title}
        </div>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function Item({ label, value }) {
  return (
    <div className="flex justify-between py-1 text-sm">
      <div className="text-gray-600">{label}</div>
      <div className="font-medium text-right max-w-[65%]">{value ?? "—"}</div>
    </div>
  );
}

function Break({ label, value, bold, hint }) {
  return (
    <div className="py-1">
      <div className="flex justify-between">
        <div className="text-gray-600">{label}</div>
        <div className={bold ? "font-bold" : "font-medium"}>{rs(value)}</div>
      </div>
      {hint ? <div className="text-xs text-gray-500 mt-0.5">{hint}</div> : null}
    </div>
  );
}

function Labeled({ label, value }) {
  return (
    <div className="mb-3">
      <label className="block text-sm font-medium mb-1">{label}</label>
      {value}
    </div>
  );
}

function LabelWithError({ text, error, optional = false }) {
  return (
    <span>
      {text} {!optional && <span className="text-red-600">*</span>}
      {error && <span className="ml-2 text-xs text-red-600">{error}</span>}
    </span>
  );
}

function StatusBadge({ status }) {
  const s = String(status || "pending").toLowerCase();
  let cls = "bg-gray-100 text-gray-800 border-gray-200";
  if (s === "accepted") cls = "bg-emerald-100 text-emerald-800 border-emerald-200";
  else if (s === "rejected") cls = "bg-rose-100 text-rose-800 border-rose-200";
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-medium ${cls}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {s}
    </span>
  );
}

function Chip({ label, value, tone = "slate" }) {
  const colors = {
    slate: "bg-white text-gray-700 border-gray-200",
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-200",
  }[tone];
  return (
    <span className={`inline-flex items-center gap-2 px-3 py-1 border rounded-full text-xs ${colors}`}>
      <span className="text-gray-500">{label}</span>
      <span className="font-medium">{value}</span>
    </span>
  );
}

function Tag({ children }) {
  return (
    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs bg-white border border-amber-300 text-amber-800">
      {children}
    </span>
  );
}
