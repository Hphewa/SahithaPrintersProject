// frontend/src/pages/inventory/SupplierView.jsx
import { useEffect, useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import api, { API_BASE } from "../../services/api";

/* --- small helpers --- */
const THEME = {
  bgSoft: "#F3F5F8",
  navy: "#0B1F44",
  navySoft: "#102a5c",
  border: "#E9EDF1",
};

const getInitials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || "")
    .join("") || "SP";

const fmtLKR = (n) =>
  n == null || Number.isNaN(Number(n))
    ? "—"
    : new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(Number(n));

const mail = (v) =>
  v ? <a className="hover:underline" href={`mailto:${v}`}>{v}</a> : <span className="text-gray-400">—</span>;
const phone = (v) =>
  v ? <a className="hover:underline" href={`tel:${v}`}>{v}</a> : <span className="text-gray-400">—</span>;

/* --- tiny atoms --- */
function InfoCell({ label, value }) {
  return (
    <div className="rounded-xl p-3" style={{ background: THEME.bgSoft, border: `1px solid ${THEME.border}` }}>
      <div className="text-xs text-gray-500">{label}</div>
      <div className="mt-0.5 text-sm font-medium">{value ?? "—"}</div>
    </div>
  );
}

/* --- file helpers --- */
const absolutize = (raw) => {
  if (!raw) return "";
  try {
    new URL(raw); // already absolute
    return raw;
  } catch {
    const base = (API_BASE || "").replace(/\/$/, "");
    return `${base}${raw.startsWith("/") ? "" : "/"}${raw}`;
  }
};

const apiPathFromAbsolute = (u) => {
  if (!u) return "";
  if (u.startsWith(API_BASE)) return u.slice(API_BASE.length) || "/";
  try {
    const parsed = new URL(u, API_BASE);
    const base = new URL(API_BASE);
    if (parsed.origin === base.origin) {
      return parsed.pathname + parsed.search;
    }
  } catch {}
  // if it's already a path (e.g. "/uploads/x.pdf"), just return it
  return u;
};

const fileNameFromUrl = (u) => {
  try {
    const url = new URL(u);
    return decodeURIComponent(url.pathname.split("/").pop() || "");
  } catch {
    const p = u.split("?")[0];
    return decodeURIComponent(p.split("/").pop() || "");
  }
};

const fmtBytes = (b) => {
  if (!b || !Number.isFinite(b)) return "";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let n = b;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(n >= 100 ? 0 : 1)} ${units[i]}`;
};

export default function SupplierView() {
  const { id } = useParams();
  const nav = useNavigate();

  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const [data, setData] = useState(null);

  useEffect(() => {
    (async () => {
      setBusy(true);
      setErr("");
      try {
        // returns {...supplier, items: []}
        const resp = await api.get(`/api/users/suppliers/${id}`);
        setData(resp.data);
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        setBusy(false);
      }
    })();
  }, [id]);

  const email = useMemo(
    () => data?.email || data?.person_id?.usermail || data?.person_id?.useremail || "-",
    [data]
  );

  const docMeta = data?.document || {};
  const rawDocUrl = docMeta?.url || data?.document_url || "";
  const docUrl = useMemo(() => absolutize(rawDocUrl), [rawDocUrl]);
  const docName = docUrl ? fileNameFromUrl(docUrl) : "";
  const docSize = docMeta?.size;

  // ---- View / Download with auth (blob) ----
  const fetchDocBlob = async () => {
    if (!docUrl) throw new Error("No document URL");
    const path = apiPathFromAbsolute(docUrl);
    const res = await api.get(path, { responseType: "blob" });
    const mime =
      res.headers?.["content-type"] ||
      (docName.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream");
    return new Blob([res.data], { type: mime });
  };

  const handleOpen = async () => {
    try {
      const blob = await fetchDocBlob();
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      // revoke later so the new tab can load it fully
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      console.error("Open failed; falling back to direct URL", e);
      window.open(docUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleDownload = async () => {
    try {
      const blob = await fetchDocBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = docName || "document";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Download failed; falling back to direct download", e);
      const a = document.createElement("a");
      a.href = docUrl;
      a.download = docName || "document";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  if (busy) {
    return (
      <div className="grid min-h-[40vh] place-items-center" style={{ background: THEME.bgSoft }}>
        <div className="animate-pulse text-gray-600">Loading…</div>
      </div>
    );
  }
  if (err) {
    return (
      <div className="mx-auto w-[98vw] max-w-5xl p-6">
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {err}
        </div>
        <button
          className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm"
          onClick={() => nav(-1)}
        >
          Back
        </button>
      </div>
    );
  }
  if (!data) return null;

  const items = Array.isArray(data.items) ? data.items : [];

  return (
    <div style={{ background: THEME.bgSoft, minHeight: "100vh" }}>
      {/* Header banner */}
      <div
        className="w-full"
        style={{ background: `linear-gradient(90deg, ${THEME.navy} 0%, ${THEME.navySoft} 100%)`, color: "#fff" }}
      >
        <div className="mx-auto w-[98vw] max-w-5xl px-6 py-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <div className="grid h-12 w-12 place-items-center rounded-full bg-white/15 text-white text-sm font-semibold">
                {getInitials(data.company_name || data.name)}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-semibold tracking-tight">
                  {data.company_name || data.name || "Supplier"}
                </h1>
                <div className="mt-1 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-white/15 px-2.5 py-1">Contact: {data.name || "—"}</span>
                  <span className="rounded-full bg-white/15 px-2.5 py-1">
                    Category: {data.supply_category || "—"}
                  </span>
                  {items.length > 0 && (
                    <span className="rounded-full bg-white/15 px-2.5 py-1">{items.length} material(s)</span>
                  )}
                </div>
              </div>
            </div>

            {/* SINGLE Back + Edit buttons here */}
            <div className="flex shrink-0 gap-2">
              <Link
                to="/inventory/suppliers"
                className="rounded-lg bg-white/15 px-4 py-2 text-sm font-semibold text-white"
                title="Back to list"
              >
                Back
              </Link>
              <Link
                to={`/inventory/suppliers/${id}`}
                className="rounded-lg bg-white px-4 py-2 text-sm font-semibold"
                style={{ color: THEME.navy }}
              >
                Edit
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto w-[98vw] max-w-5xl px-6 py-6 space-y-6">
        {/* Contact & meta */}
        <div className="grid gap-4 md:grid-cols-2">
          <InfoCell label="Contact person" value={data.name || "—"} />
          <InfoCell label="Email" value={mail(email)} />
          <InfoCell label="Phone" value={phone(data.phone_number)} />
          <InfoCell label="NIC" value={data.nic || "—"} />
          <InfoCell label="Address" value={data.address || "—"} />
          <InfoCell label="Supply category" value={data.supply_category || "—"} />
        </div>

        {/* Document (file card with View/Download using auth) */}
        <div className="rounded-2xl border bg-white" style={{ borderColor: THEME.border }}>
          <div
            className="flex items-center justify-between gap-3 border-b px-4 py-3"
            style={{ borderColor: THEME.border }}
          >
            <div className="font-medium">Document</div>
            {docUrl ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpen}
                  className="rounded-lg bg-[#0B1F44] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                >
                  Open
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                  style={{ borderColor: THEME.border }}
                >
                  Download
                </button>
              </div>
            ) : (
              <span className="text-xs text-gray-500">No document uploaded</span>
            )}
          </div>

          {docUrl ? (
            <div className="px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-lg bg-gray-100 text-gray-700">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" opacity=".2"></path>
                    <path d="M14 2v6h6M8 13h8M8 17h8M8 9h4"></path>
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{docName || "Document"}</div>
                  <div className="text-xs text-gray-500">{fmtBytes(Number(docSize))}</div>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Materials */}
        <div className="rounded-2xl border bg-white" style={{ borderColor: THEME.border }}>
          <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: THEME.border }}>
            <div className="font-medium">Materials</div>
            {items.length > 0 ? (
              <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700">
                {items.length} linked
              </span>
            ) : null}
          </div>

          {items.length === 0 ? (
            <div className="px-4 py-6 text-sm text-gray-600">No materials linked.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-left text-gray-600">
                  <tr>
                    <th className="px-4 py-3">Material</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Lead Time (days)</th>
                    <th className="px-4 py-3">Min Order Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => {
                    const zebra = idx % 2 === 1 ? "bg-gray-50/40" : "bg-white";
                    const m = it.material || {};
                    return (
                      <tr
                        key={m._id || m.id || m.name || idx}
                        className={`${zebra} border-t`}
                        style={{ borderColor: THEME.border }}
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium">{m.name || String(m)}</div>
                          <div className="mt-0.5 flex flex-wrap gap-2 text-[11px] text-gray-500">
                            {m.description ? <span className="line-clamp-1">{m.description}</span> : null}
                            {m.category ? (
                              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-700">{m.category}</span>
                            ) : null}
                            {m.uom ? (
                              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-700">UoM: {m.uom}</span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-3">{it.price != null ? fmtLKR(it.price) : "—"}</td>
                        <td className="px-4 py-3">{it.leadTimeDays ?? "—"}</td>
                        <td className="px-4 py-3">{it.minOrderQty ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer action – ONLY Edit (Back is in header) */}
        <div className="flex justify-end">
          <Link
            to={`/inventory/suppliers/${id}`}
            className="rounded-lg bg-[#0B1F44] px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
          >
            Edit supplier
          </Link>
        </div>
      </div>
    </div>
  );
}
