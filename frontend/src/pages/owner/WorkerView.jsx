// frontend/src/pages/owner/WorkerView.jsx
import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import api from "../../services/api";

/* -------- palette -------- */
const NAVY = "#0B2A6B";
const SOFT = "#F3F5F8";
const WHITE = "#FFFFFF";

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

  if (busy) return <Wrap><div style={{ color: NAVY }}>Loading…</div></Wrap>;
  if (err)  return <Wrap><div style={{ color: "crimson" }}>{err}</div></Wrap>;
  if (!w)   return <Wrap><div style={{ color: NAVY }}>Not found</div></Wrap>;

  const photo = w.profile_image_path ? `http://localhost:5000${w.profile_image_path}` : "";

  return (
    <Wrap>
      {/* Header card */}
      <div style={card}>
        <div style={cardBody}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={avatarWrap}>
              {photo ? (
                <img src={photo} alt={w.name} style={avatarImg} />
              ) : (
                <div style={{ ...avatarImg, background: SOFT }} />
              )}
            </div>
            <div>
              <h2 style={title}>{w.name}</h2>
              <div style={subline}>
                <span style={pill}>{(w.worker_role || "").toLowerCase()}</span>
              </div>
              <div style={{ marginTop: 6, color: NAVY, opacity: 0.7, fontSize: 13 }}>
                ID: <span style={{ fontFamily: "ui-monospace, Menlo, monospace" }}>{w._id.slice(-6)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Details */}
      <div style={{ ...card, marginTop: 14 }}>
        <div style={cardHead}>Worker details</div>
        <div style={cardBody}>
          <div style={grid}>
            <Info label="Email"   value={w.person_id?.usermail || "-"} />
            <Info label="Phone"   value={w.phone_number || "-"} />
            <Info label="NIC"     value={w.nic || "-"} />
            <Info label="Address" value={w.address || "-"} />
            <Info label="Task Count" value={w.task_count ?? 0} />
            <Info label="Role" value={(w.worker_role || "-").toLowerCase()} />
            <Info label="Created" value={new Date(w.createdAt).toLocaleString()} />
            <Info label="Updated" value={new Date(w.updatedAt).toLocaleString()} />
          </div>
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 14 }}>
        <Link to={`/owner/workers/${w._id}`} style={btnPrimary}>Edit</Link>
        <button onClick={() => navigate(-1)} style={btnGhost}>Back</button>
      </div>
    </Wrap>
  );
}

/* ---------------- small pieces ---------------- */
function Wrap({ children }) {
  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: "18px 16px", background: SOFT }}>
      {children}
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div style={infoBox}>
      <div style={infoLabel}>{label}</div>
      <div style={infoValue}>{value}</div>
    </div>
  );
}

/* ---------------- styles ---------------- */
const card = {
  background: WHITE,
  border: `1px solid ${SOFT}`,
  borderRadius: 18,
  boxShadow: "0 16px 44px rgba(11,42,107,0.12)",
  overflow: "hidden",
};

const cardHead = {
  background: SOFT,
  borderBottom: `1px solid ${SOFT}`,
  padding: "12px 16px",
  color: NAVY,
  fontWeight: 800,
};

const cardBody = { padding: 16, background: WHITE };

const title = { margin: 0, fontSize: 24, fontWeight: 800, color: NAVY };

const subline = { marginTop: 4 };

const pill = {
  display: "inline-block",
  padding: "6px 10px",
  borderRadius: 999,
  background: SOFT,
  color: NAVY,
  fontWeight: 700,
  textTransform: "capitalize",
  border: `1px solid ${NAVY}`,
  fontSize: 12,
};

const avatarWrap = {
  height: 96,
  width: 96,
  borderRadius: "50%",
  border: `3px solid ${NAVY}`,
  overflow: "hidden",
  background: WHITE,
};

const avatarImg = {
  height: "100%",
  width: "100%",
  objectFit: "cover",
  display: "block",
};

const grid = {
  display: "grid",
  gap: 12,
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
};

const infoBox = {
  border: `1px solid ${SOFT}`,
  borderRadius: 12,
  padding: "10px 12px",
  background: WHITE,
};

const infoLabel = {
  fontSize: 11,
  textTransform: "uppercase",
  color: NAVY,
  opacity: 0.7,
  marginBottom: 6,
  letterSpacing: 0.5,
};

const infoValue = {
  color: NAVY,
  fontSize: 15,
  fontWeight: 700,
  wordBreak: "break-word",
};

const btnBase = {
  padding: "10px 14px",
  borderRadius: 10,
  fontWeight: 800,
  fontSize: 14,
  cursor: "pointer",
  border: `1px solid ${NAVY}`,
  textDecoration: "none",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
};

const btnPrimary = { ...btnBase, background: NAVY, color: WHITE };
const btnGhost   = { ...btnBase, background: WHITE, color: NAVY };
