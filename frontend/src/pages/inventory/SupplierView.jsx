// frontend/src/pages/inventory/SupplierView.jsx
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api, { API_BASE } from "../../services/api";

export default function SupplierView() {
  const { id } = useParams();
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const [data, setData] = useState(null);

  useEffect(() => {
    (async () => {
      setBusy(true); setErr("");
      try {
        const resp = await api.get(`/api/users/suppliers/${id}`); // returns {...supplier, items:[]}
        setData(resp.data);
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        setBusy(false);
      }
    })();
  }, [id]);

  if (busy) return <div className="max-w-4xl mx-auto p-6">Loading…</div>;
  if (err)  return <div className="max-w-4xl mx-auto p-6 text-red-600">{err}</div>;
  if (!data) return null;

  const email   = data.email || data.person_id?.usermail || "-";
  const docMeta = data.document || {};
  const docPath = docMeta.url || data.document_url || "";
  const docUrl  = docPath ? `${API_BASE}${docPath}` : "";

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Supplier: {data.company_name}</h2>
        <Link className="btn" to={`/inventory/suppliers/${id}`}>Edit</Link>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <div>
          <div className="text-xs text-gray-500">Contact</div>
          <div className="font-medium">{data.name}</div>
        </div>
        <div>
          <div className="text-xs text-gray-500">Email</div>
          <div className="font-mono">{email}</div>
        </div>
        <div>
          <div className="text-xs text-gray-500">Phone</div>
          <div>{data.phone_number || "-"}</div>
        </div>
        <div>
          <div className="text-xs text-gray-500">NIC</div>
          <div>{data.nic || "-"}</div>
        </div>
        <div className="md:col-span-2">
          <div className="text-xs text-gray-500">Address</div>
          <div>{data.address || "-"}</div>
        </div>
        <div>
          <div className="text-xs text-gray-500">Supply category</div>
          <div>{data.supply_category || "-"}</div>
        </div>

        <div className="md:col-span-2">
          <div className="text-xs text-gray-500">Document</div>
          {!docUrl ? (
            <div>-</div>
          ) : (
            <a className="btn btn-sm" href={docUrl} target="_blank" rel="noreferrer">
              Open document
            </a>
          )}
        </div>
      </div>

      <div className="border rounded-lg p-3">
        <div className="mb-2 font-medium">Materials</div>
        {Array.isArray(data.items) && data.items.length ? (
          <div className="overflow-x-auto">
            <table className="table table-zebra w-full">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Price</th>
                  <th>Lead Time (days)</th>
                  <th>Min Order Qty</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((it) => (
                  <tr key={`${it.material?._id || it.material}`}>
                    <td>
                      <div className="font-medium">{it.material?.name || it.material}</div>
                      <div className="text-xs opacity-70">{it.material?.description || ""}</div>
                    </td>
                    <td>{it.price ?? "-"}</td>
                    <td>{it.leadTimeDays ?? "-"}</td>
                    <td>{it.minOrderQty ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-sm text-gray-500">No materials linked.</div>
        )}
      </div>

      <Link className="btn btn-ghost" to="/inventory/suppliers">Back</Link>
    </div>
  );
}
