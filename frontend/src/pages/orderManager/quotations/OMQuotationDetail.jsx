import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getQuotation, updateQuotation } from "../../../services/api";

// const STATUSES = ["pending", "quoted", "accepted", "rejected", "cancelled"];
const STATUSES = ["pending", "accepted", "rejected"];

// small currency helper
const rs = (n) => `Rs. ${Number(n || 0).toLocaleString()}`;

export default function OMQuotationDetail() {
  const { id } = useParams();
  const nav = useNavigate();

  const [q, setQ] = useState(null);
  const [loading, setLoading] = useState(true);

  // manager-entered fields
  const [paperSheets, setPaperSheets] = useState(0);    // <-- manager types (no auto-fill)
  const [extraCost, setExtraCost] = useState(0);        // <-- merges into Product additional
  const [status, setStatus] = useState("pending");
  const [note, setNote] = useState("");

  // New manager-entered fields
  const [paperType, setPaperType] = useState("");       // <-- Paper Type (New Input)
  const [size, setSize] = useState("");                 // <-- Size (New Input)
  const [colorMode, setColorMode] = useState("");       // <-- Color Mode (New Input)
  const [sides, setSides] = useState("");               // <-- Sides (New Input)

  // Mapping for options based on product type
  const productOptions = {
    "Sticker": {
      paperTypes: ["Sticker paper", "Glossy paper", "Matte paper"],
      sizes: ["3 x 3 in", "4 x 4 in", "5 x 5 in"],
      sides: ["single", "double"]
    },
    "Leaflet": {
      paperTypes: ["Art Paper-120gsm-matte", "Art Paper-180gsm-glossy"],
      sizes: ["A4", "A3", "A5"],
      sides: ["single", "double"]
    }
    // Add other product types if necessary
  };

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const resp = await getQuotation(id);
        const data = resp?.data ?? resp;
        setQ(data);

        setPaperSheets(0);
        setStatus(data?.status || "pending");
        setNote(data?.managerNote || "");
        setPaperType(data?.paperTypeId?.paperType || "");    // set Paper Type
        setSize(data?.sizeId?.size || "");                  // set Size
        setColorMode(data?.colorMode || "");                // set Color Mode
        setSides(data?.sides || "");                        // set Sides
      } catch (e) {
        console.error(e);
        alert("Failed to load quotation");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const calc = useMemo(() => {
    if (!q) {
      return {
        artwork: 0,
        machine: 0,
        plate: 0,
        productAdd: 0,
        paper: 0,
        total: 0,
        hints: {},
      };
    }

    const product = q.productId || {};
    const paper = q.paperTypeId || {};

    // Update color factor based on new color mode selected
    const colorFactor =
      colorMode === "TwoColor" ? 2 : colorMode === "FourColor" ? 3 : 1;

    const artwork = Number(product.artworkCost || 0);

    const machineUnit = Number(product.machineCost || 0);
    const machine = machineUnit * colorFactor;

    const plateUnit = Number(product.plateCost || 0);
    const plate = plateUnit * colorFactor;

    const prodBase = Number(product.additionalCost || 0);
    const prodEntered = Number(extraCost || 0);
    const productAdd = prodBase + prodEntered; // <-- merge manager-entered “additional cost”

    const paperUnit = Number(paper.paperPrice || 0);
    const sheets = Number(paperSheets || 0);
    const paperCost = paperUnit * sheets;

    const total = artwork + machine + plate + productAdd + paperCost;

    const hints = {
      machine: `${rs(machineUnit)} × color×${colorFactor} = ${rs(machine)}`,
      plate: `${rs(plateUnit)} × color×${colorFactor} = ${rs(plate)}`,
      productAdd: `${rs(prodBase)} + ${rs(prodEntered)} = ${rs(productAdd)}`,
      paper: `${rs(paperUnit)} × ${sheets} = ${rs(paperCost)}`,
    };

    return { artwork, machine, plate, productAdd, paper: paperCost, total, hints };
  }, [q, paperSheets, extraCost, colorMode, paperType, size, sides]);

  const onSave = async (nextStatus) => {
    try {
      await updateQuotation(q._id, {
        finalPrice: Math.round(calc.total),
        status: nextStatus ?? status,
        managerNote: note,
      });
      nav("/order-manager/quotations");
    } catch (e) {
      alert(e?.response?.data?.message || "Failed to save quotation");
    }
  };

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

      {/* Summary */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Request">
          <Item label="Customer Name" value={customerDisplay} />
          <Item label="Product Name" value={q.productId?.productName} />
          <Item label="Quantity" value={q.quantity} />
          <Item label="Paper" value={paperType} />
          <Item label="Size" value={size} />
          <Item label="Color mode" value={colorMode} />
          <Item label="Sides" value={sides} />
          <Item
            label="Need date"
            value={q.needDate ? new Date(q.needDate).toLocaleDateString() : "—"}
          />
          <Item label="Customer comments" value={q.comments || "—"} />
        </Card>

        <Card title="Current Status">
          <div className="flex items-center gap-2">
            <span className="text-gray-600">Status:</span>
            <select
              className="border rounded px-2 py-1"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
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

      {/* Generator */}
      <Card title="Quotation Generator">
        <div className="grid gap-4 md:grid-cols-2">
          {/* Inputs */}
          <div className="border rounded p-3">
            <div className="font-medium mb-2">Inputs</div>

            <Labeled
              label={`Paper sheets (unit price ${rs(q.paperTypeId?.paperPrice || 0)})`}
              value={
                <input
                  className="w-full border rounded p-2"
                  type="number"
                  min={0}
                  value={paperSheets}
                  onChange={(e) => setPaperSheets(Number(e.target.value))}
                  placeholder="Enter sheet count"
                />
              }
            />

            <Labeled
              label="Additional cost (finishing, delivery, etc.) — goes into Product additional"
              value={
                <input
                  className="w-full border rounded p-2"
                  type="number"
                  min={0}
                  value={extraCost}
                  onChange={(e) => setExtraCost(Number(e.target.value))}
                  placeholder="0"
                />
              }
            />

            {/* Paper Type */}
            <Labeled
              label="Paper Type"
              value={
                <select
                  className="w-full border rounded p-2"
                  value={paperType}
                  onChange={(e) => setPaperType(e.target.value)}
                >
                  {productOptions[q.productId?.productName]?.paperTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              }
            />

            {/* Size */}
            <Labeled
              label="Size"
              value={
                <select
                  className="w-full border rounded p-2"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                >
                  {productOptions[q.productId?.productName]?.sizes.map((sizeOption) => (
                    <option key={sizeOption} value={sizeOption}>
                      {sizeOption}
                    </option>
                  ))}
                </select>
              }
            />

            {/* Sides */}
            <Labeled
              label="Sides"
              value={
                <select
                  className="w-full border rounded p-2"
                  value={sides}
                  onChange={(e) => setSides(e.target.value)}
                >
                  {productOptions[q.productId?.productName]?.sides.map((side) => (
                    <option key={side} value={side}>
                      {side}
                    </option>
                  ))}
                </select>
              }
            />

            <div className="text-xs text-gray-500 mt-2">
              * Machine & plate costs are multiplied by color mode: OneColor ×1, TwoColor ×2,
              FourColor ×3.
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
            <Break label="Plate (color adj.)" value={calc.plate} hint={calc.hints.plate} />
            <Break
              label="Product additional (base + entered)"
              value={calc.productAdd}
              hint={calc.hints.productAdd}
            />
            <Break label="Paper" value={calc.paper} hint={calc.hints.paper} />
            <div className="h-px my-2 bg-gray-200" />
            <Break label="TOTAL" value={calc.total} bold />
          </div>
        </div>

        <div className="flex gap-2 mt-4">
          <button
            className="px-4 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
            onClick={() => onSave()}
          >
            Save (status: {status})
          </button>
          <button
            className="px-4 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
            onClick={() => onSave("accepted")}
          >
            Save as Accepted (publish to customer)
          </button>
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
