// frontend/src/pages/owner/WorkerView.jsx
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

  if (busy) {
    return (
      <div className="max-w-4xl mx-auto px-4 pt-6 pb-10">
        <div className="rounded-xl bg-slate-50 ring-1 ring-slate-200 px-3 py-2 text-[#0B2A6B]">
          Loading…
        </div>
      </div>
    );
  }
  if (err) {
    return (
      <div className="max-w-4xl mx-auto px-4 pt-6 pb-10">
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900">
          {err}
        </div>
      </div>
    );
  }
  if (!w) {
    return (
      <div className="max-w-4xl mx-auto px-4 pt-6 pb-10">
        <div className="rounded-xl bg-slate-50 ring-1 ring-slate-200 px-3 py-2 text-[#0B2A6B]">
          Not found
        </div>
      </div>
    );
  }

  const photo = w.profile_image_path ? `http://localhost:5000${w.profile_image_path}` : "";

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-10">
      {/* Header card */}
      <div className="rounded-2xl bg-white ring-1 ring-slate-200 shadow-md overflow-hidden">
        <div className="p-6">
          <div className="flex items-center gap-5">
            <div className="h-24 w-24 rounded-full ring-4 ring-white shadow-[0_0_0_3px_rgba(11,42,107,0.7)] overflow-hidden bg-white">
              {photo ? (
                <img src={photo} alt={w.name} className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full bg-slate-100" />
              )}
            </div>

            <div>
              <h2 className="m-0 text-3xl font-semibold text-[#0B2A6B]">{w.name}</h2>

              <div className="mt-1">
                <span className="inline-block rounded-full border border-[#0B2A6B] bg-slate-50 px-3 py-1 text-xs font-medium text-[#0B2A6B] capitalize">
                  {String(w.worker_role || "").toLowerCase()}
                </span>
              </div>

              <div className="mt-2 text-[13px] text-slate-600">
                ID:{" "}
                <span className="font-mono tracking-tight text-slate-700">
                  {w._id?.slice(-6)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="rounded-2xl bg-white ring-1 ring-slate-200 shadow-md overflow-hidden mt-4">
        <div className="bg-slate-50 px-6 py-3 border-b border-slate-200 text-[#0B2A6B] font-medium">
          Worker details
        </div>
        <div className="p-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Info label="Email" value={w.person_id?.usermail || "-"} />
            <Info label="Phone" value={w.phone_number || "-"} />
            <Info label="NIC" value={w.nic || "-"} />
            <Info label="Address" value={w.address || "-"} />
            <Info label="Task Count" value={w.task_count ?? 0} />
            <Info label="Role" value={String(w.worker_role || "-").toLowerCase()} />
            <Info
              label="Created"
              value={w.createdAt ? new Date(w.createdAt).toLocaleString() : "-"}
            />
            <Info
              label="Updated"
              value={w.updatedAt ? new Date(w.updatedAt).toLocaleString() : "-"}
            />
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-4 flex justify-end gap-3">
        <Link
          to={`/owner/workers/${w._id}`}
          className="rounded-full bg-[#0B2A6B] px-5 py-2.5 text-white font-semibold shadow-sm hover:opacity-95"
        >
          Edit
        </Link>
        <button
          onClick={() => navigate(-1)}
          className="rounded-full px-5 py-2.5 font-semibold text-[#0B2A6B] ring-1 ring-inset ring-[#0B2A6B] bg-white hover:bg-slate-50"
          type="button"
        >
          Back
        </button>
      </div>
    </div>
  );
}

/* -------- small piece -------- */
function Info({ label, value }) {
  return (
    <div className="rounded-xl bg-white ring-1 ring-slate-200 px-3 py-2">
      <div className="mb-1 text-[11px] uppercase tracking-wide text-slate-600">{label}</div>
      <div className="text-[15px] font-medium text-slate-800 break-words">{value}</div>
    </div>
  );
}
