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
        console.log(data); // Log the entire data to check the values
        setQ(data);
      } catch (e) {
        console.error(e);
        alert("Failed to load quotation");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (!q) return <div className="p-6">Not found</div>;

  // Display empty string or "—" if optional fields are not filled
  const displayValue = (value) => value ? value : "—";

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
          <Item label="Product" value={displayValue(q.productId?.productName)} />
          <Item label="Quantity" value={displayValue(q.quantity)} />
          <Item label="Color Mode" value={displayValue(q.colorMode)} />
          <Item label="Sides" value={displayValue(q.sides)} />
          <Item label="Need Date" value={q.needDate ? new Date(q.needDate).toLocaleDateString() : "—"} />
          <Item label="Status" value={displayValue(q.status)} />
          <Item label="Final Price" value={q.finalPrice != null ? `Rs. ${q.finalPrice}` : "—"} />
        </Card>

        <Card title="Options">
          <Item label="Paper" value={q.paperTypeId ? `${q.paperTypeId.paperType} (Rs. ${q.paperTypeId.paperPrice})` : "—"} />
          <Item label="Size" value={displayValue(q.sizeId?.size)} />
        </Card>

        <Card title="Notes">
          <div className="text-sm text-gray-800 whitespace-pre-wrap">
            {displayValue(q.comments)}
          </div>
        </Card>

        <Card title="Design File">
          {q.designFileUrl ? (
            <a
              className="text-indigo-600 hover:underline"
              href={`${API_BASE}${q.designFileUrl}`}
              target="_blank" rel="noreferrer"
            >
              Download / View
            </a>
          ) : (
            <div className="text-sm text-gray-600">No file uploaded</div>
          )}
        </Card>

        <Card title="Manager Reply">
          <Item label="Status" value={displayValue(q.status)} />
          <Item label="Manager Note" value={displayValue(q.managerNote)} />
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
      <div className="font-medium">{value}</div>
    </div>
  );
}
