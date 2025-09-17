import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
// import { getQuotation, fetchProduct, updateQuotationByManager } from "../../../services/api";
import { getQuotation, fetchProduct, updateQuotationByManager, API_BASE } from "../../../services/api";


const rs = (n) => `Rs. ${Number(n || 0).toLocaleString()}`;

const isImageUrl = (u) => /\.(png|jpe?g)$/i.test(u || "");


export default function OMQuotationDetail() {
  const { id } = useParams();
  const nav = useNavigate();

  const [q, setQ] = useState(null);
  const [loading, setLoading] = useState(true);

  // product options for this quotation's product
  const [papers, setPapers] = useState([]);
  const [sizes, setSizes] = useState([]);

  // manager-editable choices (prefill from quote; may be empty)
  const [mPaperTypeId, setMPaperTypeId] = useState("");
  const [mSizeId, setMSizeId] = useState("");
  const [mColorMode, setMColorMode] = useState("");
  const [mSides, setMSides] = useState("");

  // pricing inputs
  const [paperSheets, setPaperSheets] = useState(0);
  const [extraCost, setExtraCost] = useState(0);

  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  // freeze UI after accepting
  const [frozen, setFrozen] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const resp = await getQuotation(id);
        const data = resp?.data ?? resp;
        setQ(data);

        // load options for product
        const { papers = [], sizes = [] } = await fetchProduct(
          data.productId?._id || data.productId
        );
        setPapers(papers);
        setSizes(sizes);

        // prefill manager selection from existing quote
        setMPaperTypeId(data.paperTypeId?._id || data.paperTypeId || "");
        setMSizeId(data.sizeId?._id || data.sizeId || "");
        setMColorMode(data.colorMode || "");
        setMSides(data.sides || "");

        setNote(data?.managerNote || "");

        // NEW
        setPaperSheets(Number(data?.paperSheets ?? 0));
        setExtraCost(Number(data?.extraCost ?? 0));

        // if already accepted, start frozen
        setFrozen((data?.status || "pending") === "accepted");
      } catch (e) {
        console.error(e);
        alert("Failed to load quotation");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  // derive unit prices from selected option
  const selectedPaper = useMemo(
    () => papers.find((p) => p._id === mPaperTypeId),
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
    const colorMode = mColorMode || "OneColor"; // safe fallback for math only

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

  // what is missing?
  const missing = useMemo(() => {
    const needPaper = papers.length > 0 && !mPaperTypeId;
    const needSize = sizes.length > 0 && !mSizeId;
    const needColor = !mColorMode;
    const needSides = !mSides;
    return { needPaper, needSize, needColor, needSides };
  }, [papers, sizes, mPaperTypeId, mSizeId, mColorMode, mSides]);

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

    const action =
      nextStatus === "accepted"
        ? "accepted"
        : nextStatus === "rejected"
        ? "rejected"
        : "save";

    const confirmMsg =
      action === "accepted"
        ? "Mark this quotation as ACCEPTED and publish the final price?"
        : action === "rejected"
        ? "Mark this quotation as REJECTED?"
        : "Save changes (status will remain pending)?";

    // When accepting, enforce options + paper sheets
    if (action === "accepted" && !validate({ requireSheets: true })) {
      alert("Please complete all required options and enter paper sheets (> 0).");
      return;
    }

    if (!window.confirm(confirmMsg)) return;

    try {
      setSaving(true);

      const payload = {
        paperTypeId: mPaperTypeId || "",
        sizeId: mSizeId || "",
        colorMode: mColorMode || "",
        sides: mSides || "",
        managerNote: note,

        // NEW: persist inputs
        paperSheets: Number(paperSheets || 0),
        extraCost: Number(extraCost || 0),

      };

      if (nextStatus) payload.status = nextStatus;
      if (action === "accepted") payload.finalPrice = Math.round(calc.total);

      await updateQuotationByManager(q._id, payload);

      // reflect locally
      setQ((old) => ({
        ...old,
        status: nextStatus || old?.status || "pending",
        finalPrice:
          action === "accepted" ? Math.round(calc.total) : old?.finalPrice,
      }));

      if (action === "accepted") {
        setFrozen(true); // freeze inputs locally
        // Stay on page so they can see the frozen state and use "Need to modify"
      } else {
        // For Save / Rejected keep your previous behavior (navigate back)
        nav("/order-manager/quotations");
      }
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

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">
          Price Quotation {q.quotationNo || ""}
        </h1>
        <Link className="text-indigo-600 hover:underline" to="/order-manager/quotations">
          ← Back to list
        </Link>
      </div>

      {/* Missing-info banner */}
      {!frozen && hasMissing && (
        <div className="border border-amber-300 bg-amber-50 text-amber-800 rounded p-3">
          <div className="font-medium mb-1">Complete these before accepting/pricing:</div>
          <ul className="list-disc pl-5 text-sm">
            {missing.needPaper && <li>Paper type</li>}
            {missing.needSize && <li>Size</li>}
            {missing.needColor && <li>Color mode</li>}
            {missing.needSides && <li>Sides</li>}
          </ul>
        </div>
      )}

      {/* Summary */}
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
            className="text-indigo-600 hover:underline"
            download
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
                className="h-12 w-12 object-cover rounded border"
              />
            </a>
          )}
        </div>
      ) : "—"
    }
  />


        </Card>

        <Card title="Current Status">
          <div className="flex items-center gap-2">
            <span className="text-gray-600">Status:</span>
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-gray-100 text-gray-800 text-sm">
              {q.status}
            </span>
          </div>
          <div className="mt-3">
            <label className="text-sm text-gray-600">Manager note</label>
            <textarea
              className="w-full border rounded p-2 mt-1"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Any details about cost breakdown, deadlines, etc."
            />
          </div>
          <div className="mt-2 text-sm text-gray-600">
            Previous final price: {q.finalPrice != null ? rs(q.finalPrice) : "—"}
          </div>
        </Card>
      </div>

      {/* Option editors */}
      <Card title="Options (manager can edit)">
        <div className="grid gap-4 md:grid-cols-2">
          <Labeled
            label={
              <LabelWithError
                text="Paper type"
                error={errors.paperTypeId}
                optional={papers.length === 0}
              />
            }
            value={
              <select
                className={`w-full border rounded p-2 ${
                  errors.paperTypeId ? "border-red-400" : ""
                }`}
                value={mPaperTypeId}
                onChange={(e) => setMPaperTypeId(e.target.value)}
                disabled={frozen || !papers.length}
              >
                <option value="">
                  {papers.length ? "(select…)" : "— no paper options —"}
                </option>
                {papers.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.paperType} {p.paperPrice ? `(Rs. ${p.paperPrice})` : ""}
                  </option>
                ))}
              </select>
            }
          />

          <Labeled
            label={
              <LabelWithError
                text="Size"
                error={errors.sizeId}
                optional={sizes.length === 0}
              />
            }
            value={
              <select
                className={`w-full border rounded p-2 ${
                  errors.sizeId ? "border-red-400" : ""
                }`}
                value={mSizeId}
                onChange={(e) => setMSizeId(e.target.value)}
                disabled={frozen || !sizes.length}
              >
                <option value="">
                  {sizes.length ? "(select…)" : "— no size options —"}
                </option>
                {sizes.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.size}
                  </option>
                ))}
              </select>
            }
          />

          <Labeled
            label={<LabelWithError text="Color mode" error={errors.colorMode} />}
            value={
              <select
                className={`w-full border rounded p-2 ${
                  errors.colorMode ? "border-red-400" : ""
                }`}
                value={mColorMode}
                onChange={(e) => setMColorMode(e.target.value)}
                disabled={frozen}
              >
                <option value="">(select…)</option>
                <option>OneColor</option>
                <option>TwoColor</option>
                <option>FourColor</option>
              </select>
            }
          />

          <Labeled
            label={<LabelWithError text="Sides" error={errors.sides} />}
            value={
              <select
                className={`w-full border rounded p-2 ${
                  errors.sides ? "border-red-400" : ""
                }`}
                value={mSides}
                onChange={(e) => setMSides(e.target.value)}
                disabled={frozen}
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
          <div className="border rounded p-3">
            <div className="font-medium mb-2">Inputs</div>

            <Labeled
              label={`Paper sheets (unit price ${rs(selectedPaper?.paperPrice || 0)})`}
              value={
                <>
                  <input
                    className={`w-full border rounded p-2 ${
                      errors.paperSheets ? "border-red-400" : ""
                    }`}
                    type="number"
                    min={0}
                    value={paperSheets}
                    onChange={(e) => setPaperSheets(Number(e.target.value))}
                    placeholder="Enter sheet count"
                    disabled={frozen}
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
                  className="w-full border rounded p-2"
                  type="number"
                  min={0}
                  value={extraCost}
                  onChange={(e) => setExtraCost(Number(e.target.value))}
                  placeholder="0"
                  disabled={frozen}
                />
              }
            />

            <div className="text-xs text-gray-500 mt-2">
              * Machine & plate costs are multiplied by color mode: OneColor ×1,
              TwoColor ×2, FourColor ×3.
            </div>
          </div>

          {/* Breakdown */}
          <div className="border rounded p-3">
            <div className="font-medium mb-2">Breakdown</div>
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

        <div className="flex gap-2 mt-4">
          {frozen ? (
            <button
              className="px-4 py-2 rounded bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
              onClick={() => setFrozen(false)}
              title="Unlock fields to change options/inputs"
            >
              Need to modify
            </button>
          ) : (
            <>
              <button
                className="px-4 py-2 rounded bg-gray-900 text-white hover:bg-gray-800 disabled:opacity-50"
                disabled={saving}
                onClick={() => onSave()} // keep "pending"
              >
                {saving ? "Saving…" : "Save (status: pending)"}
              </button>

              <button
                className="px-4 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                disabled={
                  saving ||
                  Object.values(missing).some(Boolean) ||
                  Number(paperSheets) <= 0
                }
                title={
                  Object.values(missing).some(Boolean)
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
                className="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                disabled={saving}
                onClick={() => onSave("rejected")}
              >
                Mark Rejected
              </button>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}

function Card({ title, children }) {
  return (
    <div className="border rounded p-4">
      <div className="font-semibold mb-2">{title}</div>
      {children}
    </div>
  );
}
function Item({ label, value }) {
  return (
    <div className="flex text-sm justify-between py-1">
      <div className="text-gray-600">{label}</div>
      <div className="font-medium">{value ?? "—"}</div>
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
