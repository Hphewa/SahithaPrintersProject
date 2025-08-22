import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";

export default function AccountProfile() {
  const { user, login } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  // Person (account)
  const [person, setPerson] = useState(null); // { _id, usermail, status, lastLoginAt, loginCount, ... }

  // Role-specific document
  const [roleDoc, setRoleDoc] = useState(null);

  // Customer fields
  const [email, setEmail] = useState("");
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [phone, setPhone] = useState("");

  // Admin/Worker/Supplier
  const [name, setName] = useState("");

  const primary = (user?.primary || "").toLowerCase();
  const pid = user?.person_id;

  // Map all possible "admin-like" primaries to admin endpoints
  const isAdminLike = ["admin", "owner", "order_manager", "inventory_manager"].includes(primary);
  const isWorkerLike = ["worker", "designer", "delivery"].includes(primary);

  // Resolve endpoints by role (FIX: prefixed with /api)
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
    supplier: {
      get: `/api/users/suppliers/by-person/${pid}`,
      put: `/api/users/suppliers/by-person/${pid}`,
    },
  };

  // Get the endpoint set to use for this role
  const currentEP =
    primary === "customer"
      ? roleEndpoints.customer
      : isAdminLike
      ? roleEndpoints.admin
      : isWorkerLike
      ? roleEndpoints.worker
      : primary === "supplier"
      ? roleEndpoints.supplier
      : null;

  useEffect(() => {
    if (!user || !pid) return;
    (async () => {
      setLoading(true);
      setErr("");
      setOk("");
      try {
        // Person (for email/status/meta display)  (FIX: prefixed with /api)
        const p = (await api.get(`/api/users/persons/${pid}`)).data;
        setPerson(p);

        if (!currentEP) {
          throw new Error(`Unsupported role: ${primary}`);
        }

        // Role-specific doc
        const rd = (await api.get(currentEP.get)).data;
        setRoleDoc(rd);

        // Seed form fields
        if (primary === "customer") {
          setEmail(p.usermail || "");
          setFirst(rd.first_name || "");
          setLast(rd.last_name || "");
          setPhone(rd.phone_number || "");
        } else {
          setName(rd.name || "");
          setPhone(rd.phone_number || "");
        }
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid, primary]);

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

    // update person email (if changed)  (FIX: prefixed with /api)
    if (Object.keys(personPayload).length) {
      const p2 = (await api.put(`/api/users/persons/${pid}`, personPayload)).data;
      setPerson(p2);
      if (personPayload.usermail) {
        // keep auth context in sync
        login({ ...user, email: personPayload.usermail });
      }
    }

    // update customer record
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

  const onSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr("");
    setOk("");
    try {
      if (primary === "customer") {
        await saveCustomer();
      } else {
        await saveNamePhone(); // admin-like / worker-like / supplier
      }
      setOk("Profile updated.");
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message);
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        Please <Link className="link" to="/login">log in</Link>.
      </div>
    );
  }

  // ----- small render helpers -----
  const InfoRow = ({ label, value }) => (
    <div className="flex items-baseline gap-2 text-sm">
      <span className="w-40 text-gray-500">{label}</span>
      <span className="font-medium">{value ?? "-"}</span>
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto p-6">
      <h2 className="text-xl font-semibold mb-4">My Profile</h2>

      {loading && <div>Loading…</div>}
      {err && <div className="text-red-600 mb-3">{err}</div>}
      {ok && <div className="text-green-700 mb-3">{ok}</div>}

      {!loading && person && roleDoc && currentEP && (
        <>
          {/* Edit form */}
          <form onSubmit={onSave} className="grid gap-4 mb-8">
            {/* EMAIL: editable for customer; read-only otherwise */}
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
                  <p className="text-xs text-gray-500">
                    Changing your email updates your login.
                  </p>
                </>
              ) : (
                <div className="px-3 py-2 rounded border bg-gray-50 text-sm">
                  {person.usermail}
                </div>
              )}
            </div>

            {/* NAME fields */}
            {primary === "customer" ? (
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">First name</label>
                  <input
                    className="input input-bordered w-full"
                    value={first}
                    onChange={(e) => setFirst(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Last name</label>
                  <input
                    className="input input-bordered w-full"
                    value={last}
                    onChange={(e) => setLast(e.target.value)}
                    required
                  />
                </div>
              </div>
            ) : (
              <div className="grid gap-2">
                <label className="text-sm font-medium">Name</label>
                <input
                  className="input input-bordered w-full"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            {/* PHONE */}
            <div>
              <label className="text-sm font-medium">Phone</label>
              <input
                className="input input-bordered w-full"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="07X-XXXXXXX"
              />
            </div>

            <div className="flex gap-2">
              <button className="btn" disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
              </button>
              <Link className="btn btn-ghost" to="/">
                Back
              </Link>
            </div>
          </form>

          {/* Read-only details section (role & account meta) */}
          <div className="rounded border p-4 bg-gray-50">
            <h3 className="font-semibold mb-3 text-sm">Details</h3>

            {/* Account meta */}
            <InfoRow label="Account status" value={person.status} />
            <InfoRow
              label="Last login"
              value={person.lastLoginAt ? new Date(person.lastLoginAt).toLocaleString() : "-"}
            />
            <InfoRow label="Login count" value={person.loginCount} />

            <div className="h-px my-3 bg-gray-200" />

            {/* Role-specific extras */}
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

            {primary === "supplier" && (
              <>
                <InfoRow label="Company" value={roleDoc.company_name} />
                <InfoRow label="Supply category" value={roleDoc.supply_category} />
                <InfoRow label="Document URL" value={roleDoc.document_url} />
                <InfoRow label="Address" value={roleDoc.address} />
                <InfoRow label="NIC" value={roleDoc.nic} />
                <InfoRow label="Phone" value={roleDoc.phone_number} />
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
