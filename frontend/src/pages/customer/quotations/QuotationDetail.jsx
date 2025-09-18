import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { fetchQuotation, API_BASE } from "../../../services/api";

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

  const fmtMoney = (n) =>
    typeof n === "number" ? `Rs. ${n.toLocaleString("en-LK")}` : "—";

  // Only show price when accepted
  const finalPriceDisplay =
    q?.status === "accepted" && typeof q?.finalPrice === "number"
      ? fmtMoney(q.finalPrice)
      : "—";

  if (loading) return <div className="p-6">Loading…</div>;
  if (!q) return <div className="p-6">Not found</div>;

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">
          Quotation {q.quotationNo || ""}
        </h1>
        <Link to="/customer/quotations" className="text-indigo-600 hover:underline">
          ← Back to list
        </Link>
      </div>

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
          <Item label="Status" value={q.status} />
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
          <div className="text-sm text-gray-800 whitespace-pre-wrap">
            {q.comments || "—"}
          </div>
        </Card>

        <Card title="Design File">
          {q.designFileUrl ? (
            <a
              className="text-indigo-600 hover:underline"
              href={`${API_BASE}${q.designFileUrl}`}
              target="_blank"
              rel="noreferrer"
            >
              Download / View
            </a>
          ) : (
            <div className="text-sm text-gray-600">No file uploaded</div>
          )}
        </Card>

        <Card title="Manager Reply">
          <Item label="Status" value={q.status} />
          <Item label="Manager Note" value={q.managerNote || "—"} />
        </Card>
      </div>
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
