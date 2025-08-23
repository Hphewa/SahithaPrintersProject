// frontend/src/pages/orderManager/quotations/OMQuotationDetail.jsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getQuotation, updateQuotation } from "../../../services/api";

const STATUSES = ["pending", "quoted", "accepted", "rejected", "cancelled"];

export default function OMQuotationDetail() {
  const { id } = useParams();
  const nav = useNavigate();

  const [q, setQ] = useState(null);
  const [loading, setLoading] = useState(true);

  // editable manager fields
  const [paperSheets, setPaperSheets] = useState(0);
  const [extraCost, setExtraCost] = useState(0);
  const [status, setStatus] = useState("quoted");
  const [note, setNote] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        // Backend usually returns { data: quotation }
        const resp = await getQuotation(id);
        const data = resp?.data ?? resp; // unwrap if needed
        setQ(data);

        // defaults for generator
        setPaperSheets(data?.quantity || 0);
        setStatus(data?.status || "quoted");
        setNote(data?.managerNote || "");
      } catch (e) {
        console.error(e);
        alert("Failed to load quotation");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const calc = useMemo(() => {
    if (!q) return { artwork: 0, machine: 0, plate: 0, productAdd: 0, paper: 0, extras: 0, total: 0 };

    const product = q.productId || {};
    const paper = q.paperTypeId || {};

    const colorFactor =
      q.colorMode === "TwoColor" ? 2 : q.colorMode === "FourColor" ? 3 : 1;

    const artwork = Number(product.artworkCost || 0);
    const machine = Number(product.machineCost || 0) * colorFactor;
    const plate = Number(product.plateCost || 0) * colorFactor;
    const productAdd = Number(product.additionalCost || 0);

    const paperUnit = Number(paper.paperPrice || 0);
    const paperCost = paperUnit * Number(paperSheets || 0);

    const extras = Number(extraCost || 0);

    const total = artwork + machine + plate + productAdd + paperCost + extras;

    return { artwork, machine, plate, productAdd, paper: paperCost, extras, total };
  }, [q, paperSheets, extraCost]);

  const onSave = async (nextStatus) => {
    try {
      await updateQuotation(q._id, {
        finalPrice: Math.round(calc.total), // or keep exact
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

  // Display customer name (falls back to id/email/phone if name fields missing)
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
          {/* keep label text, show customer's name from DB */}
          <Item label="Customer ID" value={customerDisplay} />
          <Item label="Product" value={q.productId?.productName} />
          <Item label="Quantity" value={q.quantity} />
          <Item label="Paper" value={q.paperTypeId?.paperType} />
          <Item label="Size" value={q.sizeId?.size} />
          <Item label="Color mode" value={q.colorMode} />
          <Item label="Sides" value={q.sides} />
          <Item label="Need date" value={q.needDate ? new Date(q.needDate).toLocaleDateString() : "—"} />
          <Item label="Customer comments" value={q.comments || "—"} />
        </Card>

        <Card title="Current Status">
          <div className="flex items-center gap-2">
            <span className="text-gray-600">Status:</span>
            <select className="border rounded px-2 py-1" value={status} onChange={(e)=>setStatus(e.target.value)}>
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="mt-3">
            <label className="text-sm text-gray-600">Manager note</label>
            <textarea
              className="w-full border rounded p-2 mt-1"
              rows={3}
              value={note}
              onChange={(e)=>setNote(e.target.value)}
              placeholder="Any details about cost breakdown, deadlines, etc."
            />
          </div>
          <div className="mt-2 text-sm text-gray-600">
            Previous final price: {q.finalPrice != null ? `Rs. ${q.finalPrice}` : "—"}
          </div>
        </Card>
      </div>

      {/* Generator */}
      <Card title="Quotation Generator">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="border rounded p-3">
            <div className="font-medium mb-2">Inputs</div>

            <Labeled value={
              <input
                className="w-full border rounded p-2"
                type="number"
                min={0}
                value={paperSheets}
                onChange={(e)=>setPaperSheets(Number(e.target.value))}
              />
            } label={`Paper sheets (unit price Rs. ${q.paperTypeId?.paperPrice || 0})`} />

            <Labeled value={
              <input
                className="w-full border rounded p-2"
                type="number"
                min={0}
                value={extraCost}
                onChange={(e)=>setExtraCost(Number(e.target.value))}
              />
            } label="Additional cost (finishing, delivery, etc.)" />

            <div className="text-xs text-gray-500 mt-2">
              * Machine & plate costs are multiplied by color mode:
              OneColor ×1, TwoColor ×2, FourColor ×3.
            </div>
          </div>

          <div className="border rounded p-3">
            <div className="font-medium mb-2">Breakdown</div>
            <Break label="Artwork" value={calc.artwork} />
            <Break label="Machine (color adj.)" value={calc.machine} />
            <Break label="Plate (color adj.)" value={calc.plate} />
            <Break label="Product additional" value={calc.productAdd} />
            <Break label="Paper" value={calc.paper} />
            <Break label="Extra (entered)" value={calc.extras} />
            <div className="h-px my-2 bg-gray-200" />
            <Break label="TOTAL" value={calc.total} bold />
          </div>
        </div>

        <div className="flex gap-2 mt-4">
          <button className="px-4 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
                  onClick={() => onSave()}>
            Save (status: {status})
          </button>
          <button className="px-4 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                  onClick={() => onSave("accepted")}>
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

function Break({ label, value, bold }) {
  return (
    <div className="flex justify-between py-1">
      <div className="text-gray-600">{label}</div>
      <div className={bold ? "font-bold" : "font-medium"}>Rs. {Math.round(value || 0)}</div>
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
