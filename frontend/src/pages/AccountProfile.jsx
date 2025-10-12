// src/pages/AccountProfile.jsx
import { useEffect, useMemo, useState } from "react";
import api, { API_BASE, changeMyPassword } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";

// supplier helpers
import {
  fetchMySupplierProfile,
  updateMySupplierProfile,
  listRawMaterials,
  listMySupplierMaterials,
  createSupplierMaterialLink,
  updateSupplierMaterialLink,
  deleteSupplierMaterialLink,
} from "../services/api";

/* ---------- Tiny palette (supplier-only UI uses these) ---------- */
const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const BORDER = "#E9EDF1";
const DANGER = "#DC2626";
const OK = "#16A34A";

export default function AccountProfile() {
  const { user, login } = useAuth();

  // password change (all roles)
  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confPass, setConfPass] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const [person, setPerson] = useState(null);
  const [roleDoc, setRoleDoc] = useState(null);

  // Shared
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");

  // Customer fields
  const [email, setEmail] = useState("");
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");

  // Supplier-only fields
  const [companyName, setCompanyName] = useState("");
  const [address, setAddress] = useState("");

  // ✅ Multi-category (supplier-specific)
  const [supplyCategories, setSupplyCategories] = useState([]);
  const [docFile, setDocFile] = useState(null);

  // Supplier: materials
  const [materials, setMaterials] = useState([]);
  const [myMaterials, setMyMaterials] = useState([]);
  const [rowChanges, setRowChanges] = useState({});
  const [adding, setAdding] = useState({
    materialId: "",
    price: "",
    leadTimeDays: "",
    minOrderQty: "",
    active: true,
  });
  const [loadingMaterials, setLoadingMaterials] = useState(false);

  const primary = (user?.primary || "").toLowerCase();
  const pid = user?.person_id;

  const isAdminLike = ["admin", "owner", "order_manager", "inventory_manager"].includes(primary);
  const isWorkerLike = ["worker", "designer", "delivery"].includes(primary);
  const isSupplier = primary === "supplier";

  const roleEndpoints = {
    customer: {
      get: `/api/users/customers/by-person/${pid}`,
      put: `/api/users/customers/by-person/${pid}`,
    },
    admin: {
      get: `/api/users/admins/by-person/${pid}`,
      put: `/api/users/admins/by-person/${pid}`,
    },
    worker: {
      get: `/api/users/workers/by-person/${pid}`,
      put: `/api/users/workers/by-person/${pid}`,
    },
  };

  const currentEP =
    primary === "customer"
      ? roleEndpoints.customer
      : isAdminLike
      ? roleEndpoints.admin
      : isWorkerLike
      ? roleEndpoints.worker
      : null;

  useEffect(() => {
    if (!user || !pid) return;
    (async () => {
      setLoading(true);
      setErr("");
      setOk("");
      try {
        const p = (await api.get(`/api/users/persons/${pid}`)).data;
        setPerson(p);

        if (isSupplier) {
          const me = await fetchMySupplierProfile();
          setRoleDoc(me);

          setName(me.name || "");
          setPhone(me.phone_number || "");
          setCompanyName(me.company_name || "");
          setAddress(me.address || "");

          // ✅ read multi (new) or fallback to single (legacy)
          const effCats =
            Array.isArray(me.supply_categories) && me.supply_categories.length
              ? me.supply_categories
              : me.supply_category
              ? [me.supply_category]
              : [];
          setSupplyCategories(effCats);

          const mats = await listRawMaterials();
          const rows = mats?.data || mats?.items || mats || [];
          setMaterials(Array.isArray(rows) ? rows : []);

          await refreshMyMaterials();
        } else {
          if (!currentEP) throw new Error(`Unsupported role: ${primary}`);
          const rd = (await api.get(currentEP.get)).data;
          setRoleDoc(rd);

          if (primary === "customer") {
            setEmail(p.usermail || "");
            setFirst(rd.first_name || "");
            setLast(rd.last_name || "");
            setPhone(rd.phone_number || "");
          } else {
            setName(rd.name || "");
            setPhone(rd.phone_number || "");
          }
        }
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid, primary]);

  async function refreshMyMaterials() {
    setLoadingMaterials(true);
    try {
      const mine = await listMySupplierMaterials();
      // accept [], {items:[]}, {data:[]}, {data:{items:[]}}
      const rows =
        Array.isArray(mine) ? mine :
        Array.isArray(mine?.items) ? mine.items :
        Array.isArray(mine?.data) ? mine.data :
        Array.isArray(mine?.data?.items) ? mine.data.items :
        [];
      setMyMaterials(rows);
      setRowChanges({});
    } finally {
      setLoadingMaterials(false);
    }
  }

  // Build distinct categories from the raw-materials list
  const categories = useMemo(() => {
    const s = new Set(materials.map((m) => (m.category || "").trim()).filter(Boolean));
    return Array.from(s).sort();
  }, [materials]);

  // Sets for “already linked” & “available to add”
  const existingMaterialIds = useMemo(
    () =>
      new Set((myMaterials || []).map((l) => l?.material?._id || l?.materialId || l?.material)),
    [myMaterials]
  );

  // ✅ Show materials that match ANY chosen category
  const availableMaterials = useMemo(() => {
    if (!supplyCategories.length) return [];
    return (materials || [])
      .filter((m) => !existingMaterialIds.has(m?._id || m?.id))
      .filter((m) => supplyCategories.includes(m.category));
  }, [materials, existingMaterialIds, supplyCategories]);

  const supplierDocUrl =
    roleDoc?.document?.url
      ? `${API_BASE}${roleDoc.document.url}`
      : roleDoc?.document_url
      ? `${API_BASE}${roleDoc.document_url}`
      : "";

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        Please <Link className="link" to="/login">log in</Link>.
      </div>
    );
  }

  // ----- save helpers (common code unchanged) -----
  const saveCustomer = async () => {
    const personPayload = {};
    const custPayload = {};

    if ((email || "") !== (person.usermail || "")) {
      personPayload.usermail = (email || "").trim().toLowerCase();
    }
    if ((first || "") !== (roleDoc.first_name || "")) custPayload.first_name = first;
    if ((last || "") !== (roleDoc.last_name || "")) custPayload.last_name = last;
    if ((phone || "") !== (roleDoc.phone_number || "")) custPayload.phone_number = phone;

    if (Object.keys(personPayload).length) {
      const p2 = (await api.put(`/api/users/persons/${pid}`, personPayload)).data;
      setPerson(p2);
      if (personPayload.usermail) login({ ...user, email: personPayload.usermail });
    }
    if (Object.keys(custPayload).length) {
      const c2 = (await api.put(roleEndpoints.customer.put, custPayload)).data;
      setRoleDoc(c2);
    }
  };

  const saveNamePhone = async () => {
    const payload = {};
    if ((name || "") !== (roleDoc.name || "")) payload.name = name;
    if ((phone || "") !== (roleDoc.phone_number || "")) payload.phone_number = phone;
    if (Object.keys(payload).length) {
      const updated = (await api.put(currentEP.put, payload)).data;
      setRoleDoc(updated);
    }
  };

  // ✅ supplier-specific: save multi categories (and keep legacy in sync)
  const saveSupplier = async () => {
    await updateMySupplierProfile(
      {
        name,
        phone_number: phone,
        address,
        company_name: companyName,
        supply_categories: supplyCategories,           // new multi
        supply_category: supplyCategories[0] || "",    // legacy string (first)
      },
      docFile || undefined
    );
    const me = await fetchMySupplierProfile();
    setRoleDoc(me);
    setDocFile(null);
  };

  const onSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr("");
    setOk("");
    try {
      if (isSupplier) {
        await saveSupplier();
      } else if (primary === "customer") {
        await saveCustomer();
      } else {
        await saveNamePhone();
      }
      setOk("Profile updated.");
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setSaving(false);
    }
  };

  async function onChangePassword(e) {
    e.preventDefault();
    setErr("");
    setOk("");
    if (!newPass || newPass.length < 6) {
      setErr("New password must be at least 6 characters");
      return;
    }
    if (newPass !== confPass) {
      setErr("Passwords do not match");
      return;
    }
    setSavingPwd(true);
    try {
      await changeMyPassword({ currentPassword: curPass, newPassword: newPass });
      setOk("Password updated.");
      setCurPass("");
      setNewPass("");
      setConfPass("");
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setSavingPwd(false);
    }
  }

  // ---------- Supplier materials: row helpers ----------
  const setRow = (id, field, value) =>
    setRowChanges((r) => ({ ...r, [id]: { ...(r[id] || {}), [field]: value } }));

  const rowDirty = (id) => !!rowChanges[id] && Object.keys(rowChanges[id]).length > 0;

  const num = (v) => (v === "" || v === null || v === undefined ? undefined : Number(v));
  const int = (v) => (v === "" || v === null || v === undefined ? undefined : parseInt(v, 10));

  const saveRow = async (id) => {
    try {
      const patch = rowChanges[id] || {};
      const payload = {
        ...(patch.price !== undefined ? { price: num(patch.price) } : {}),
        ...(patch.leadTimeDays !== undefined ? { leadTimeDays: int(patch.leadTimeDays) } : {}),
        ...(patch.minOrderQty !== undefined ? { minOrderQty: int(patch.minOrderQty) } : {}),
        ...(patch.active !== undefined ? { active: !!patch.active } : {}),
      };
      await updateSupplierMaterialLink(id, payload);
      await refreshMyMaterials();
      setOk("Material row updated.");
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    }
  };

  const removeRow = async (id) => {
    if (!window.confirm("Remove this material from your list?")) return;
    try {
      await deleteSupplierMaterialLink(id);
      await refreshMyMaterials();
      setOk("Material removed.");
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    }
  };

  // ✅ supplier-specific: send materialId (backend also accepts 'material', but this is correct)
  const addMaterial = async () => {
    if (!adding.materialId) return;
    try {
      const body = {
        materialId: adding.materialId,
        price: adding.price === "" ? undefined : num(adding.price),
        leadTimeDays: adding.leadTimeDays === "" ? undefined : int(adding.leadTimeDays),
        minOrderQty: adding.minOrderQty === "" ? undefined : int(adding.minOrderQty),
        active: !!adding.active,
      };
      await createSupplierMaterialLink(body);
      setAdding({ materialId: "", price: "", leadTimeDays: "", minOrderQty: "", active: true });
      await refreshMyMaterials();
      setOk("Material added.");
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    }
  };

  // ---------- UI ----------
  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">My Profile</h2>
        <Link className="btn btn-ghost" to={isSupplier ? "/supplier" : "/"}>Back</Link>
      </div>

      {err && <div className="mt-3 text-red-600">{err}</div>}
      {ok && <div className="mt-3 text-green-700">{ok}</div>}
      {loading && <div className="mt-3">Loading…</div>}

      {!loading && person && roleDoc && (
        <>
          {/* Edit form */}
          <form onSubmit={onSave} className="grid gap-4 mt-6 mb-8">
            {/* EMAIL (common) */}
            <div className="grid gap-2">
              <label className="text-sm font-medium">Email</label>
              {primary === "customer" ? (
                <>
                  <input
                    type="email"
                    className="input input-bordered"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <p className="text-xs text-gray-500">Changing your email updates your login.</p>
                </>
              ) : (
                <div className="px-3 py-2 rounded border bg-gray-50 text-sm">{person.usermail}</div>
              )}
            </div>

            {/* NAME fields (common) */}
            {primary === "customer" ? (
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">First name</label>
                  <input className="input input-bordered w-full" value={first} onChange={(e) => setFirst(e.target.value)} required />
                </div>
                <div>
                  <label className="text-sm font-medium">Last name</label>
                  <input className="input input-bordered w-full" value={last} onChange={(e) => setLast(e.target.value)} required />
                </div>
              </div>
            ) : (
              <div className="grid gap-2">
                <label className="text-sm font-medium">Name</label>
                <input className="input input-bordered w-full" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
            )}

            {/* PHONE (common) */}
            <div>
              <label className="text-sm font-medium">Phone</label>
              <input className="input input-bordered w-full" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07X-XXXXXXX" />
            </div>

            {/* SUPPLIER-ONLY FIELDS */}
            {isSupplier && (
              <>
                <div>
                  <label className="text-sm font-medium">Company</label>
                  <input className="input input-bordered w-full" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                </div>
                <div>
                  <label className="text-sm font-medium">Address</label>
                  <input className="input input-bordered w-full" value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>

                {/* ✅ Multi-category chip picker (supplier-specific) */}
                <div>
                  <label className="text-sm font-medium">Supply categories</label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {categories.map((c) => {
                      const on = supplyCategories.includes(c);
                      return (
                        <button
                          type="button"
                          key={c}
                          onClick={() =>
                            setSupplyCategories((prev) =>
                              on ? prev.filter((x) => x !== c) : [...prev, c]
                            )
                          }
                          className="px-3 py-1 rounded-full text-sm border"
                          style={{
                            borderColor: on ? NAVY : BORDER,
                            background: on ? CLOUD : "#fff",
                            color: on ? NAVY : "#111827",
                          }}
                          title={c}
                        >
                          {on ? "✓ " : ""}{c}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    The “Add material” list below is filtered by the categories you select.
                  </p>
                </div>

                {/* ==== Supplier Document (unchanged common layout) ==== */}
                <SupplierDocumentField
                  supplierDocUrl={supplierDocUrl}
                  docFile={docFile}
                  setDocFile={setDocFile}
                />
              </>
            )}

            <div className="flex gap-2">
              <button className="btn" style={{ backgroundColor: NAVY, color: "#fff", borderColor: NAVY }} disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
              </button>
              <Link className="btn btn-ghost" to={isSupplier ? "/supplier" : "/"}>Back</Link>
            </div>
          </form>

          {/* Change password (all roles; common) */}
          <div className="rounded border p-4 bg-gray-50 mt-8 mb-10">
            <h3 className="font-semibold mb-3 text-sm">Change password</h3>
            <form className="grid gap-3" onSubmit={onChangePassword}>
              <div>
                <label className="text-sm font-medium">Current password</label>
                <input
                  type="password"
                  className="input input-bordered w-full"
                  value={curPass}
                  onChange={(e) => setCurPass(e.target.value)}
                  placeholder="Enter current password"
                  autoComplete="current-password"
                  required
                />
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">New password</label>
                  <input
                    type="password"
                    className="input input-bordered w-full"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="At least 6 characters"
                    autoComplete="new-password"
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Confirm new password</label>
                  <input
                    type="password"
                    className="input input-bordered w-full"
                    value={confPass}
                    onChange={(e) => setConfPass(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>
              <div>
                <button className="btn" disabled={savingPwd}>
                  {savingPwd ? "Updating…" : "Update password"}
                </button>
              </div>
            </form>
          </div>

          {/* Supplier materials editor (supplier-specific props) */}
          {isSupplier && (
            <div className="mt-6 md:mt-10">
              <SupplierMaterialsEditor
                loadingMaterials={loadingMaterials}
                supplyCategories={supplyCategories}   
                availableMaterials={availableMaterials}
                adding={adding}
                setAdding={setAdding}
                addMaterial={addMaterial}
                myMaterials={myMaterials}
                rowChanges={rowChanges}
                setRowChanges={setRowChanges}
                setRow={setRow}
                rowDirty={rowDirty}
                saveRow={saveRow}
                removeRow={removeRow}
              />
            </div>
          )}

          {/* Details card only for non-suppliers (common) */}
          {!isSupplier && (
            <div className="rounded border p-4 bg-gray-50 mt-6">
              <h3 className="font-semibold mb-3 text-sm">Details</h3>
              <InfoRow label="Account status" value={person.status} />
              <InfoRow label="Last login" value={person.lastLoginAt ? new Date(person.lastLoginAt).toLocaleString() : "-"} />
              <InfoRow label="Login count" value={person.loginCount} />
              <div className="h-px my-3 bg-gray-200" />
              {primary === "customer" && (
                <>
                  <InfoRow label="First name" value={roleDoc.first_name} />
                  <InfoRow label="Last name" value={roleDoc.last_name} />
                  <InfoRow label="Phone" value={roleDoc.phone_number} />
                </>
              )}
              {isAdminLike && (
                <>
                  <InfoRow label="Admin role" value={roleDoc.admin_role} />
                  <InfoRow label="Phone" value={roleDoc.phone_number} />
                </>
              )}
              {isWorkerLike && (
                <>
                  <InfoRow label="Worker role" value={roleDoc.worker_role} />
                  <InfoRow label="Address" value={roleDoc.address} />
                  <InfoRow label="NIC" value={roleDoc.nic} />
                  <InfoRow label="Phone" value={roleDoc.phone_number} />
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* =========================================
   Supplier-only subcomponents (local only)
   ========================================= */

function SupplierDocumentField({ supplierDocUrl, docFile, setDocFile }) {
  const fileInfo = fileInfoFromUrl(supplierDocUrl);

  // turn absolute URL back into API path for axios (so auth header is sent)
  const toApiPath = (u) => {
    if (!u) return "";
    if (u.startsWith(API_BASE)) return u.slice(API_BASE.length);
    try {
      const parsed = new URL(u, API_BASE);
      const api = new URL(API_BASE);
      // if same origin, use the path so axios adds Authorization
      if (parsed.origin === api.origin) return parsed.pathname + parsed.search;
    } catch {}
    // fallback (works if already a /path)
    return u;
  };

  const fetchBlob = async () => {
    const path = toApiPath(supplierDocUrl);
    // use the authenticated axios instance
    const res = await api.get(path, { responseType: "blob" });
    // try to keep server-provided MIME; default to PDF so it renders correctly
    const mime = res.headers?.["content-type"] || (fileInfo.ext === "pdf" ? "application/pdf" : "application/octet-stream");
    return new Blob([res.data], { type: mime });
  };

  const onView = async () => {
    try {
      const blob = await fetchBlob();
      const url = window.URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      // do not revoke immediately; let the new tab read it
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      console.error("View failed; falling back to direct URL", e);
      // last-resort fallback
      window.open(supplierDocUrl, "_blank", "noopener,noreferrer");
    }
  };

  const onDownload = async () => {
  try {
    const blob = await fetchBlob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;                             // <- clean line (no stray characters)
    a.download = fileInfo.name || "document";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (e) {
    console.error("Download failed; falling back to direct download", e);
    // fallback direct download
    const a = document.createElement("a");
    a.href = supplierDocUrl;
    a.download = fileInfo.name || "document";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
};

  return (
    <div className="grid gap-2">
      <label className="text-sm font-medium">Supplier document</label>

      {supplierDocUrl ? (
        <div
          className="flex items-center justify-between rounded-lg border p-3"
          style={{ backgroundColor: "#F3F5F8", borderColor: "#E9EDF1" }}
        >
          <div className="truncate text-sm font-medium" title={fileInfo.name}>
            {fileInfo.name}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-sm"
              style={{ backgroundColor: "#0B2A6B", color: "#fff", borderColor: "#0B2A6B" }}
              onClick={onView}
            >
              View
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={onDownload}>
              Download
            </button>
          </div>
        </div>
      ) : (
        <div className="text-xs text-gray-600">No document uploaded yet.</div>
      )}

      <input
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
        className="file-input file-input-bordered w-full"
        onChange={(e) => setDocFile(e.target.files?.[0] || null)}
      />
      <div className="text-xs text-gray-500 mt-1">Max 15MB. Upload to replace the current file.</div>
    </div>
  );
}

function SupplierMaterialsEditor({
  loadingMaterials,
  supplyCategories,       // ← array of selected categories
  availableMaterials,
  adding,
  setAdding,
  addMaterial,
  myMaterials,
  rowChanges,
  setRowChanges,
  setRow,
  rowDirty,
  saveRow,
  removeRow,
}) {
  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-sm">Materials you supply</h3>

      {loadingMaterials ? (
        <div className="text-sm">Loading…</div>
      ) : (
        <>
          {/* Add new material */}
          <div className="rounded-lg border p-3" style={{ backgroundColor: "#ffffff", borderColor: BORDER }}>
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-medium">Add a material</div>
              <div className="text-xs px-2 py-1 rounded-full" style={{ backgroundColor: CLOUD }}>
                Category filter:{" "}
                <span className="font-semibold">
                  {supplyCategories.length ? supplyCategories.join(", ") : "—"}
                </span>
              </div>
            </div>

            <div className="grid md:grid-cols-5 gap-2">
              <select
                className="select select-bordered w-full"
                value={adding.materialId}
                onChange={(e) => setAdding((s) => ({ ...s, materialId: e.target.value }))}
                disabled={!supplyCategories.length}
              >
                {!supplyCategories.length && <option value="">Select supply categories first…</option>}
                {supplyCategories.length > 0 && <option value="">Select material…</option>}
                {supplyCategories.length > 0 &&
                  availableMaterials.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name} ({m.category})
                    </option>
                  ))}
              </select>
              <input
                type="number"
                placeholder="Unit price"
                className="input input-bordered w-full"
                value={adding.price}
                onChange={(e) => setAdding((s) => ({ ...s, price: e.target.value }))}
              />
              <input
                type="number"
                placeholder="Lead time (days)"
                className="input input-bordered w-full"
                value={adding.leadTimeDays}
                onChange={(e) => setAdding((s) => ({ ...s, leadTimeDays: e.target.value }))}
              />
              <input
                type="number"
                placeholder="Min order"
                className="input input-bordered w-full"
                value={adding.minOrderQty}
                onChange={(e) => setAdding((s) => ({ ...s, minOrderQty: e.target.value }))}
              />
              <div className="flex items-center gap-3">
                <label className="label cursor-pointer gap-2">
                  <span className="label-text text-sm">Active</span>
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={adding.active}
                    onChange={(e) => setAdding((s) => ({ ...s, active: e.target.checked }))}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ backgroundColor: NAVY, color: "#fff", borderColor: NAVY }}
                  onClick={addMaterial}
                  disabled={!adding.materialId}
                >
                  Add
                </button>
              </div>
            </div>
          </div>

          {/* Edit existing links */}
          {myMaterials.length === 0 ? (
            <div className="text-sm text-gray-600">No linked raw materials yet.</div>
          ) : (
            <div className="overflow-auto rounded-lg border" style={{ borderColor: BORDER }}>
              <table className="min-w-full text-sm">
                <thead className="sticky top-0 z-10" style={{ backgroundColor: CLOUD }}>
                  <tr className="text-left">
                    <th className="px-3 py-2">Material</th>
                    <th className="px-3 py-2">UOM</th>
                    <th className="px-3 py-2">Unit price</th>
                    <th className="px-3 py-2">Lead time (days)</th>
                    <th className="px-3 py-2">Min order</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 w-48">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {myMaterials.map((link, idx) => {
                    const id = link._id;
                    const draft = rowChanges[id] || {};
                    const val = (key, fallback = "") =>
                      draft[key] !== undefined ? draft[key] : (link[key] ?? fallback);
                    const rowBg = idx % 2 === 0 ? "#ffffff" : "#FBFCFE";

                    return (
                      <tr key={id} className="border-t" style={{ backgroundColor: rowBg, borderColor: BORDER }}>
                        <td className="px-3 py-2">
                          <div className="font-medium">{link.material?.name}</div>
                          <div className="text-xs text-gray-500">{link.material?.category}</div>
                        </td>
                        <td className="px-3 py-2">{link.material?.uom}</td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            className="input input-bordered input-xs w-32"
                            value={val("price", "")}
                            onChange={(e) => setRow(id, "price", e.target.value)}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            className="input input-bordered input-xs w-28"
                            value={val("leadTimeDays", "")}
                            onChange={(e) => setRow(id, "leadTimeDays", e.target.value)}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            className="input input-bordered input-xs w-24"
                            value={val("minOrderQty", "")}
                            onChange={(e) => setRow(id, "minOrderQty", e.target.value)}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className="px-2 py-1 rounded-full text-xs font-medium"
                            style={{
                              backgroundColor: val("active", link.active) ? "#ECFDF5" : "#F3F4F6",
                              color: val("active", link.active) ? OK : "#6B7280",
                            }}
                          >
                            {val("active", link.active) ? "Active" : "Inactive"}
                          </span>
                          <label className="label cursor-pointer ml-3">
                            <input
                              type="checkbox"
                              className="checkbox checkbox-sm"
                              checked={!!val("active", link.active)}
                              onChange={(e) => setRow(id, "active", e.target.checked)}
                            />
                          </label>
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            className="btn btn-xs"
                            style={{ backgroundColor: NAVY, color: "#fff", borderColor: NAVY }}
                            disabled={!rowDirty(id)}
                            onClick={() => saveRow(id)}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs ml-2"
                            disabled={!rowDirty(id)}
                            onClick={() =>
                              setRowChanges((r) => {
                                const n = { ...r };
                                delete n[id];
                                return n;
                              })
                            }
                          >
                            Reset
                          </button>
                          <button
                            type="button"
                            className="btn btn-xs ml-2"
                            style={{ backgroundColor: DANGER, color: "#fff", borderColor: DANGER }}
                            onClick={() => removeRow(id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ---------- tiny helpers ---------- */
function fileInfoFromUrl(url) {
  if (!url) return { name: "—", ext: "" };
  try {
    const u = new URL(url, API_BASE);
    const name = decodeURIComponent(u.pathname.split("/").pop() || "file");
    const ext = (name.split(".").pop() || "").toLowerCase();
    return { name, ext };
  } catch {
    const name = url.split("/").pop() || "file";
    const ext = (name.split(".").pop() || "").toLowerCase();
    return { name, ext };
  }
}

function InfoRow({ label, value }) {
  return (
    <div className="flex items-baseline gap-2 text-sm">
      <span className="w-40 text-gray-500">{label}</span>
      <span className="font-medium">{value ?? "-"}</span>
    </div>
  );
}
