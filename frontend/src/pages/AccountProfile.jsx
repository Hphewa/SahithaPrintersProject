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
  const [supplyCategory, setSupplyCategory] = useState("");
  const [docFile, setDocFile] = useState(null);

  // Supplier: materials
  const [materials, setMaterials] = useState([]);      // all raw materials
  const [myMaterials, setMyMaterials] = useState([]);  // linked rows
  const [rowChanges, setRowChanges] = useState({});    // staged edits per link id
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
          setSupplyCategory(me.supply_category || "");

          // load list for dropdown + my current links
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
      setMyMaterials(mine || []);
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
      new Set(
        (myMaterials || []).map((l) => l?.material?._id || l?.materialId || l?.material)
      ),
    [myMaterials]
  );

  // Only show materials that match the supplier's chosen category
  const availableMaterials = useMemo(
    () =>
      (materials || [])
        .filter((m) => !existingMaterialIds.has(m?._id || m?.id))
        .filter((m) => !supplyCategory || m.category === supplyCategory),
    [materials, existingMaterialIds, supplyCategory]
  );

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

  // ----- save helpers -----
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


  
  const saveSupplier = async () => {
    await updateMySupplierProfile(
      {
        name,
        phone_number: phone,
        address,
        company_name: companyName,
        supply_category: supplyCategory,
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
    setErr(""); setOk("");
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
      setCurPass(""); setNewPass(""); setConfPass("");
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
            {/* EMAIL */}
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

            {/* NAME fields */}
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

            {/* PHONE */}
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
                <div>
                  <label className="text-sm font-medium">Supply category</label>
                  <select className="select select-bordered w-full" value={supplyCategory} onChange={(e) => setSupplyCategory(e.target.value)}>
                    <option value="">-- Select category --</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1">The “Add material” list below is filtered by this category.</p>
                </div>

                <div>
                  <label className="text-sm font-medium">Supplier document</label>
                  {supplierDocUrl ? (
                    <div className="text-xs mb-1">
                      Current:{" "}
                      <a className="link" href={supplierDocUrl} target="_blank" rel="noreferrer">
                        Open current file
                      </a>
                    </div>
                  ) : null}
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                    className="file-input file-input-bordered w-full"
                    onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                  />
                  <div className="text-xs text-gray-500 mt-1">Leave empty to keep the current file. Max 15MB.</div>
                </div>
              </>
            )}

            <div className="flex gap-2">
              <button className="btn" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
              <Link className="btn btn-ghost" to={isSupplier ? "/supplier" : "/"}>Back</Link>
            </div>
          </form>


          {/* Change password (all roles) */}
          <div className="rounded border p-4 bg-gray-50 mt-2">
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





          {/* Supplier materials editor */}
          {isSupplier && (
            <div className="space-y-4">
              <h3 className="font-semibold text-sm">Materials you supply</h3>

              {loadingMaterials ? (
                <div className="text-sm">Loading…</div>
              ) : (
                <>
                  {/* Add new material */}
                  <div className="rounded border p-3 bg-white">
                    <div className="text-sm font-medium mb-2">Add a material</div>
                    <div className="grid md:grid-cols-5 gap-2">
                      <select
                        className="select select-bordered w-full"
                        value={adding.materialId}
                        onChange={(e) => setAdding((s) => ({ ...s, materialId: e.target.value }))}
                        disabled={!supplyCategory}
                      >
                        {!supplyCategory && <option value="">Select a supply category first…</option>}
                        {supplyCategory && <option value="">Select material…</option>}
                        {supplyCategory &&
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
                        <button className="btn btn-sm" onClick={addMaterial} disabled={!adding.materialId}>
                          Add
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Edit existing links */}
                  {myMaterials.length === 0 ? (
                    <div className="text-sm text-gray-600">No linked raw materials yet.</div>
                  ) : (
                    <div className="overflow-auto rounded border bg-white">
                      <table className="min-w-full text-sm">
                        <thead className="bg-gray-100">
                          <tr className="text-left">
                            <th className="px-3 py-2">Material</th>
                            <th className="px-3 py-2">UOM</th>
                            <th className="px-3 py-2">Unit price</th>
                            <th className="px-3 py-2">Lead time (days)</th>
                            <th className="px-3 py-2">Min order</th>
                            <th className="px-3 py-2">Active</th>
                            <th className="px-3 py-2 w-44">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {myMaterials.map((link) => {
                            const id = link._id;
                            const draft = rowChanges[id] || {};
                            const val = (key, fallback = "") =>
                              draft[key] !== undefined ? draft[key] : (link[key] ?? fallback);

                            return (
                              <tr key={id} className="border-t">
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
                                  <input
                                    type="checkbox"
                                    className="checkbox checkbox-sm"
                                    checked={!!val("active", link.active)}
                                    onChange={(e) => setRow(id, "active", e.target.checked)}
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <button className="btn btn-xs" disabled={!rowDirty(id)} onClick={() => saveRow(id)}>
                                    Save
                                  </button>
                                  <button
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
                                  <button className="btn btn-error btn-xs ml-2" onClick={() => removeRow(id)}>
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
          )}

          {/* Details card only for non-suppliers */}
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

function InfoRow({ label, value }) {
  return (
    <div className="flex items-baseline gap-2 text-sm">
      <span className="w-40 text-gray-500">{label}</span>
      <span className="font-medium">{value ?? "-"}</span>
    </div>
  );
}
