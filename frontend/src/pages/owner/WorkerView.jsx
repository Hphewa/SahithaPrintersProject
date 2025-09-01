import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import api from "../../services/api";

export default function WorkerView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const [w, setW] = useState(null);

  useEffect(() => {
    (async () => {
      setBusy(true);
      setErr("");
      try {
        const { data } = await api.get(`/api/users/workers/${id}`);
        setW(data);
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        setBusy(false);
      }
    })();
  }, [id]);

  if (busy) return <div className="max-w-3xl mx-auto p-6">Loading…</div>;
  if (err)  return <div className="max-w-3xl mx-auto p-6 text-red-600">{err}</div>;
  if (!w)   return <div className="max-w-3xl mx-auto p-6">Not found</div>;

  const photo = w.profile_image_path ? `http://localhost:5000${w.profile_image_path}` : "";

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex items-center gap-6 mb-6">
        <div className="h-24 w-24 rounded-full bg-base-200 overflow-hidden">
          {photo ? (
            <img src={photo} alt={w.name} className="h-full w-full object-cover" />
          ) : null}
        </div>
        <div>
          <h2 className="text-2xl font-semibold">{w.name}</h2>
          <div className="text-sm opacity-80 capitalize">{w.worker_role}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <Info label="Email" value={w.person_id?.usermail} />
        <Info label="Phone" value={w.phone_number || "-"} />
        <Info label="NIC" value={w.nic || "-"} />
        <Info label="Address" value={w.address || "-"} />
        <Info label="Task Count" value={w.task_count ?? 0} />
        <Info label="Image URL" value={w.image_url || "-"} />
        <Info label="Created" value={new Date(w.createdAt).toLocaleString()} />
        <Info label="Updated" value={new Date(w.updatedAt).toLocaleString()} />
      </div>

      <div className="flex gap-2">
        <Link className="btn" to={`/owner/workers/${w._id}`}>Edit</Link>
        <button className="btn btn-ghost" onClick={() => navigate(-1)}>Back</button>
      </div>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="p-4 rounded-xl border border-base-300">
      <div className="text-xs uppercase opacity-60">{label}</div>
      <div className="text-base">{value}</div>
    </div>
  );
}
