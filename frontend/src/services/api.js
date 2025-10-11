// frontend/src/services/api.js
// src/services/api.js

import axios from "axios";

/* =========================
 * Base URLs (CRA safe)
 * ========================= */
export const API_BASE =
  process.env.REACT_APP_API_BASE_URL || "http://localhost:5000";

export const SOCKET_URL =
  process.env.REACT_APP_SOCKET_URL || API_BASE;

/* =========================
 * Axios instance (+ token)
 * ========================= */
const api = axios.create({
  baseURL: API_BASE,
});

// attach token on every request
api.interceptors.request.use((config) => {
  const token =
    localStorage.getItem("token") || localStorage.getItem("sp_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// auto-logout on 401
api.interceptors.response.use(
  (resp) => resp,
  (error) => {
    const status = error?.response?.status;
    if (status === 401) {
      try {
        localStorage.removeItem("sp_token");
        localStorage.removeItem("token");
        localStorage.removeItem("sp_user");
        localStorage.removeItem("customerId");
      } catch {}
      if (window.location.pathname !== "/login") {
        window.location.assign("/login");
      }
    }
    return Promise.reject(error);
  }
);

export default api;

/* =========================
 * Small helpers
 * ========================= */
async function fetchJSON(path, options = {}) {
  const token =
    localStorage.getItem("token") || localStorage.getItem("sp_token");

  const res = await fetch(API_BASE + path, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    credentials: "include",
    ...options,
  });

  if (!res.ok) {
    // IMPORTANT: read as text to avoid JSON parse error on HTML error pages
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} ${res.statusText} - ${text}`);
  }
  return res.json();
}

/* =========================
 * Auth / Session helpers
 * ========================= */
export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("sp_user") || "null");
  } catch {
    return null;
  }
}
export function getCachedCustomerId() {
  return localStorage.getItem("customerId") || "";
}
export async function getCurrentCustomerId() {
  const cached = getCachedCustomerId();
  if (cached) return cached;

  const u = getCurrentUser();
  if (!u || (u.primary || "").toLowerCase() !== "customer") return null;

  const { data } = await api.get(
    `/api/users/customers/by-person/${u.person_id}`
  );

  const id = data?._id ?? data?.data?._id ?? data?.customer?._id ?? null;
  if (id) localStorage.setItem("customerId", id);
  return id;
}

// ✅ keep exactly one logout() export
export function logout() {
  try {
    localStorage.removeItem("sp_token");
    localStorage.removeItem("token");
    localStorage.removeItem("sp_user");
    localStorage.removeItem("customerId");
  } catch {}
}

export async function getCurrentCustomerIdStrict() {
  const id = await getCurrentCustomerId();
  if (!id) {
    const u = getCurrentUser();
    const msg = !u
      ? "Please sign in."
      : (u.primary || "").toLowerCase() !== "customer"
      ? "Please sign in with a customer account."
      : "We couldn’t find your customer profile.";
    const err = new Error(msg);
    err.code = "NO_CUSTOMER_ID";
    throw err;
  }
  return id;
}


// ---- Display name helper (per role) ----
export async function fetchMyDisplayName() {
  const u = getCurrentUser();
  if (!u?.person_id) return "";

  const pid = u.person_id;
  const primary = (u.primary || "").toLowerCase();

  try {
    if (primary === "customer") {
      const { data } = await api.get(`/api/users/customers/by-person/${pid}`);
      const d = data?.data || data || {};
      return (d.first_name || "").toString().trim();
    }

    if (primary === "supplier") {
      const { data } = await api.get(`/api/users/suppliers/by-person/${pid}`);
      const d = data?.data || data || {};
      return (d.name || "").toString().trim();
    }

    // Admins come back with primary "owner" | "order_manager" | "inventory_manager"
    if (["owner", "order_manager", "inventory_manager", "admin"].includes(primary)) {
      const { data } = await api.get(`/api/users/admins/by-person/${pid}`);
      const d = data?.data || data || {};
      return (d.name || "").toString().trim();
    }

    // Workers: designer | worker | delivery
    if (["designer", "worker", "delivery"].includes(primary)) {
      const { data } = await api.get(`/api/users/workers/by-person/${pid}`);
      const d = data?.data || data || {};
      return (d.name || "").toString().trim();
    }

    return "";
  } catch {
    return "";
  }
}


export async function changeMyPassword({ currentPassword, newPassword }) {
  const u = getCurrentUser();
  if (!u?.person_id) throw new Error("Not signed in");
  const { data } = await api.put(`/api/users/persons/${u.person_id}/password`, {
    current_password: currentPassword || "",
    new_password: newPassword,
  });
  return data;
}

/* =========================
 * Workers
 * ========================= */
export async function fetchWorkers(page = 1, limit = 50) {
  const { data } = await api.get(`/api/users/workers`, {
    params: { page, limit },
  });
  return data.items || data.data || [];

  // const { data } = await api.get(
  //   `/api/users/workers?page=${page}&limit=${limit}`
  // );
  // return data.items || [];
}
export async function fetchWorker(id) {
  const { data } = await api.get(`/api/users/workers/${id}`);
  return data.worker || data.data || data;
}

/* =========================
 * Raw Materials
 * ========================= */
export async function createRawMaterial(payload) {
  const { data } = await api.post(`/api/rawmaterials`, payload);
  return data;
}
export async function listRawMaterials() {
  const { data } = await api.get(`/api/rawmaterials`);
  return data?.data || data?.items || [];
}
export async function getRawMaterial(id) {
  const { data } = await api.get(`/api/rawmaterials/${id}`);
  return data?.data || data;
}
export async function updateRawMaterial(id, payload) {
  const { data } = await api.put(`/api/rawmaterials/${id}`, payload);
  return data;
}
export async function deleteRawMaterial(id) {
  const { data } = await api.delete(`/api/rawmaterials/${id}`);
  return data;
}

/* =========================
 * Products (public + admin)
 * ========================= */

// ✅ keep a single pair of createProduct/uploadProductImage
export async function createProduct(payload) {
  const { data } = await api.post(`/api/products`, payload);
  return data; // { message, productId }
}
export async function uploadProductImage(productId, file, alt = "") {
  const form = new FormData();
  form.append("image", file);
  if (alt) form.append("alt", alt);
  const { data } = await api.post(`/api/products/${productId}/images`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.image;
}

/* Newer helpers used by some pages */
export async function fetchProducts(page = 1, limit = 50) {
  const { data } = await api.get(`/api/products`, { params: { page, limit } });
  return data.items || data.data || [];
}
export async function fetchProduct(id) {
  const { data } = await api.get(`/api/products/${id}`);
  return {
    product: data.product || data.data?.product || data,
    papers: data.papers || data.data?.papers || [],
    sizes: data.sizes || data.data?.sizes || [],
    images: data.images || data.data?.images || [],
  };
}
export async function fetchProductsForCustomer() {
  const { data } = await api.get(`/api/products/customer`);
  return data.data || data.items || [];
}
export async function fetchProductForCustomer(id) {
  const { data } = await api.get(`/api/products/customer/${id}`);
  return data.data || data.product || data || null;
}

/* Legacy names – kept for compatibility with ProductsList.jsx & ProductEdit.jsx */
export async function getProducts({ page = 1, limit = 20 } = {}) {
  const { data } = await api.get(`/api/products`, { params: { page, limit } });
  return data; // { page, limit, total, pages, items }
}
export async function getProduct(id) {
  const { data } = await api.get(`/api/products/${id}`);
  // normalize to { product, papers, sizes, images }
  return {
    product: data.product || data.data?.product || data,
    papers: data.papers || data.productPapers || data.data?.papers || [],
    sizes: data.sizes || data.productSizes || data.data?.sizes || [],
    images: data.images || data.data?.images || [],
  };
}
export async function updateProduct(id, body) {
  const { data } = await api.put(`/api/products/${id}`, body);
  return data;
}
export async function deleteProduct(id) {
  const { data } = await api.delete(`/api/products/${id}`);
  return data;
}

/* =========================
 * Quotations
 * ========================= */
export async function fetchQuotationsByCustomer(
  customerId = getCachedCustomerId()
) {
  if (!customerId) throw new Error("Missing customerId");
  const { data } = await api.get(`/api/quotations/by-customer/${customerId}`);
  return data.data || data.items || [];
}
export async function fetchQuotation(id) {
  const { data } = await api.get(`/api/quotations/${id}`);
  return data.data || data.quotation || data || null;
}

// alias used in several components
export async function getQuotation(id) {
  const { data } = await api.get(`/api/quotations/${id}`);
  return data?.data || data;
}
export async function listQuotations({ page = 1, limit = 100, status = "" } = {}) {
  const { data } = await api.get(`/api/quotations`, {
    params: { page, limit, status },
  });
  return data?.data || data?.items || [];
}

export async function createQuotation(payload, designFile) {
  if (designFile) {
    const form = new FormData();
    Object.entries(payload).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") form.append(k, v);
    });
    form.append("designFile", designFile);
    const { data } = await api.post(`/api/quotations`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data.data || data.quotation || null;
  }
  const { data } = await api.post(`/api/quotations`, payload);
  return data.data || data.quotation || null;
}
export async function updateQuotationStatus(id, status) {
  const { data } = await api.put(`/api/quotations/${id}/status`, { status });
  return data.data || data.quotation || null;
}
export async function deleteQuotation(id) {
  const { data } = await api.delete(`/api/quotations/${id}`);
  return data.deleted ?? (data.success ? 1 : 0);
}

// customer edit screen
export async function updateCustomerQuotation(id, payload, designFile) {
  if (designFile) {
    const form = new FormData();
    Object.entries(payload).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") form.append(k, v);
    });
    form.append("designFile", designFile);
    const { data } = await api.put(`/api/quotations/${id}`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data.data || data;
  }
  const { data } = await api.put(`/api/quotations/${id}`, payload);
  return data.data || data;
}

// order-manager price/status updates
export async function updateQuotation(id, payload) {
  let last;
  if (payload.finalPrice != null || payload.managerNote != null) {
    const { data } = await api.put(`/api/quotations/${id}/price`, {
      finalPrice: payload.finalPrice,
      managerNote: payload.managerNote,
    });
    last = data?.data || data;
  }
  if (payload.status) {
    const { data } = await api.put(`/api/quotations/${id}/status`, {
      status: payload.status,
    });
    last = data?.data || data;
  }
  return last;
}

// explicit endpoint used by your OMQuotationDetail
export async function updateQuotationByManager(id, payload) {
  const { data } = await api.put(`/api/quotations/${id}/manager`, payload);
  return data?.data ?? data;
}

/* =========================
 * Orders
 * ========================= */
export async function getBankAccounts() {
  const { data } = await api.get(`/api/orders/bank-accounts`);
  return data.data || [];
}
export async function createOrder({
  quotationId,
  deliveryMode,
  deliveryAddress,
  advanceAmount,
  advanceReceipt,
}) {
  const form = new FormData();
  form.append("quotationId", quotationId);
  form.append("deliveryMode", deliveryMode);
  if (deliveryMode === "delivery")
    form.append("deliveryAddress", deliveryAddress || "");
  if (advanceAmount != null) form.append("advanceAmount", advanceAmount);
  if (advanceReceipt) form.append("advanceReceipt", advanceReceipt);
  const { data } = await api.post(`/api/orders`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.data || data;
}

export async function listOrders({ page = 1, limit = 50, status = "", customerId = "" } = {}) {
  const { data } = await api.get(`/api/orders`, {
    params: { page, limit, status, customerId },
  });
  return data.data || [];
}
export async function getOrder(id) {
  const { data } = await api.get(`/api/orders/${id}`);
  return data.data || data;
}

export async function updateOrderStatus(id, { nextStatus, etaDate, managerNote }) {
  const { data } = await api.put(`/api/orders/${id}/status`, {
    nextStatus,
    etaDate,
    managerNote,
  });
  return data.data || data;
}
export async function uploadFinalReceipt(id, { amount, file }) {
  const form = new FormData();
  if (amount != null) form.append("amount", amount);
  if (file) form.append("finalReceipt", file);
  const { data } = await api.put(`/api/orders/${id}/final-payment`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.data || data;
}
export async function verifyOrderPayment(id, { kind, verified }) {
  const { data } = await api.put(`/api/orders/${id}/verify-payment`, {
    kind,
    verified,
  });
  return data.data || data;
}

/** ⬇️ NEW: Customer cancels (deletes) an order while SUBMITTED */
export async function deleteOrder(id) {
  const { data } = await api.delete(`/api/orders/${id}`);
  return data; // { message: "Deleted", deleted: 1 }
}

/** Customer updates own order while SUBMITTED */
export async function updateMyOrder(id, { deliveryMode, deliveryAddress, advanceReceipt } = {}) {
  const form = new FormData();
  if (deliveryMode) form.append("deliveryMode", deliveryMode);
  if (deliveryMode === "delivery") form.append("deliveryAddress", deliveryAddress || "");
  if (advanceReceipt) form.append("advanceReceipt", advanceReceipt); // optional replace
  const { data } = await api.put(`/api/orders/${id}`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.data || data;
}


/* =========================
 * Owner + Tasks
 * ========================= */
export async function fetchConfirmableOrders({
  page = 1,
  limit = 50,
  statuses = "submitted,confirmed",
} = {}) {
  const { data } = await api.get(`/api/orders/confirmables`, {
    params: { page, limit, statuses },
  });
  return data;
}

export async function listOrdersOwner({ status = "", page = 1, limit = 50 } = {}) {
  const { data } = await api.get(`/api/orders`, { params: { status, page, limit } });
  return data?.data || [];
}
export async function listTasksByOrder(orderId) {
  const { data } = await api.get(`/api/tasks/by-order/${orderId}`);
  return data?.data || [];
}
export async function createTaskForOrder(orderId, payload) {
  const { data } = await api.post(`/api/tasks/by-order/${orderId}`, payload);
  return data?.data || data;
}
export async function updateTask(taskId, payload) {
  const { data } = await api.put(`/api/tasks/${taskId}`, payload);
  return data?.data || data;
}
export async function deleteTask(taskId) {
  const { data } = await api.delete(`/api/tasks/${taskId}`);
  return data;
}
export async function createNextPhase(taskId) {
  const { data } = await api.post(`/api/tasks/${taskId}/next-phase`);
  return data?.data || data;
}
export async function listWorkersAll() {
  const { data } = await api.get(`/api/users/workers`, {
    params: { page: 1, limit: 200 },
  });
  return data?.data || data?.items || [];
}
export async function listWorkersLite() {
  const { data } = await api.get(`/api/users/workers`, {
    params: { page: 1, limit: 500, sort: "name" },
  });
  return (data?.data || []).map((w) => ({ _id: w._id, name: w.name }));
}
export async function fetchAssigneesByType(type) {
  const { data } = await api.get(`/api/tasks/assignees`, { params: { type } });
  return data?.data || [];
}
export async function markOrderReady(orderId) {
  const { data } = await api.put(`/api/orders/${orderId}/mark-ready`);
  return data?.data || data;
}

/* =========================
 * Deliveries
 * ========================= */
export async function createDeliveryForOrder(orderId, payload) {
  const { data } = await api.post(`/api/deliveries/by-order/${orderId}`, payload);
  return data?.data || data;
}
export async function listDeliveries() {
  const { data } = await api.get(`/api/deliveries`);
  return data?.data || [];
}
export async function listMyDeliveries() {
  const { data } = await api.get(`/api/deliveries/for-me`);
  return data?.data || [];
}
export async function getDelivery(id) {
  const { data } = await api.get(`/api/deliveries/${id}`);
  return data?.data || data;
}
export async function getDeliveryByOrder(orderId) {
  const { data } = await api.get(`/api/deliveries/by-order/${orderId}`);
  return data?.data || null;
}
export async function updateDelivery(id, payload) {
  const { data } = await api.put(`/api/deliveries/${id}`, payload);
  return data?.data || data;
}
export async function updateDeliveryStatus(id, status) {
  const { data } = await api.put(`/api/deliveries/${id}/status`, { status });
  return data?.data || data;
}
export async function completeDelivery(id, payload) {
  const { data } = await api.put(`/api/deliveries/${id}/complete`, payload);
  return data?.data || data;
}
export async function cancelDeliveryWithReason(id, { reason, note }) {
  const { data } = await api.put(`/api/deliveries/${id}/cancel`, {
    reason,
    note,
  });
  return data?.data || data;
}
export async function cancelDelivery(id) {
  const { data } = await api.delete(`/api/deliveries/${id}`);
  return data?.data || data;
}

/* =========================
 * Task usage (worker)
 * ========================= */
export async function listMyTasks(params = {}) {
  const { data } = await api.get(`/api/tasks/for-me`, { params });
  return data?.data || [];
}
export async function submitTaskUsage(taskId, payload) {
  const { data } = await api.post(`/api/tasks/${taskId}/usage`, payload);
  return data?.data || data;
}
export async function getTaskUsage(taskId) {
  const { data } = await api.get(`/api/tasks/${taskId}/usage`);
  return data?.data || null;
}
export async function listUsageInbox({ status = "pending" } = {}) {
  const { data } = await api.get(`/api/tasks/usage/inbox`, { params: { status } });
  return data?.data || [];
}
export async function verifyTaskUsage(usageId, { approve, note } = {}) {
  const { data } = await api.put(`/api/tasks/usage/${usageId}/verify`, { approve, note });
  return data?.data || data;
}

/* =========================
 * Supply Orders (inventory + supplier)
 * ========================= */
export async function suppliersForMaterial(materialId) {
  const { data } = await api.get(
    `/api/supply-orders/suppliers-for/${materialId}`
  );
  return data.data || [];
}

export async function createSupplyOrder({
  materialId,
  supplierId,
  quantity,
  needDate,
  note,
}) {
  const payload = { materialId, supplierId, quantity, note };
  if (needDate) payload.needDate = needDate;
  const { data } = await api.post(`/api/supply-orders`, payload);
  return data.data || data;
}
export async function listSupplyOrders({ page = 1, limit = 50 } = {}) {
  const { data } = await api.get(`/api/supply-orders`, {
    params: { page, limit },
  });
  return data.data || [];
}
export async function getSupplyOrder(id) {
  const { data } = await api.get(`/api/supply-orders/${id}`);
  return data.data || data;
}
export async function updateSupplyOrder(id, payload) {
  const { data } = await api.put(`/api/supply-orders/${id}`, payload);
  return data.data || data;
}
export async function updateSupplyOrderStatus(id, status) {
  const { data } = await api.put(`/api/supply-orders/${id}/status`, { status });
  return data.data || data;
}
export async function deleteSupplyOrder(id) {
  const { data } = await api.delete(`/api/supply-orders/${id}`);
  return data.ok ? 1 : 0;
}

/* =========================
 * SUPPLIER area
 * ========================= */

/** Profile (me) */
export async function fetchMySupplierProfile() {
  const u = getCurrentUser();
  if (!u?.person_id) throw new Error("Not signed in");
  const { data } = await api.get(`/api/users/suppliers/by-person/${u.person_id}`);
  return data?.data || data?.supplier || data;
}
export async function updateMySupplierProfile(body, docFile) {
  const u = getCurrentUser();
  if (!u?.person_id) throw new Error("Not signed in");
  const url = `/api/users/suppliers/by-person/${u.person_id}`;

  if (docFile) {
    const form = new FormData();
    Object.entries(body || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") form.append(k, v);
    });
    form.append("document", docFile); // field name matches upload.single("document")
    const { data } = await api.put(url, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data?.data || data;
  } else {
    const { data } = await api.put(url, body || {});
    return data?.data || data;
  }
}

/** Supplier ↔ RawMaterial links (mine) */
// Keep both functions on the same base path: /my
export async function listMySupplierMaterials() {
  const { data } = await api.get(`/api/supplier-materials/my`);
  // normalize various shapes
  return Array.isArray(data) ? data
       : Array.isArray(data?.items) ? data.items
       : Array.isArray(data?.data) ? data.data
       : Array.isArray(data?.data?.items) ? data.data.items
       : [];
}

export async function createSupplierMaterialLink(payload) {
  // UI provides materialId; backend usually expects "material"
  const body = {
    material: payload.materialId,                      // 👈 map to "material"
    ...(payload.price !== "" && payload.price != null ? { price: Number(payload.price) } : {}),
    ...(payload.leadTimeDays !== "" && payload.leadTimeDays != null ? { leadTimeDays: parseInt(payload.leadTimeDays, 10) } : {}),
    ...(payload.minOrderQty !== "" && payload.minOrderQty != null ? { minOrderQty: parseInt(payload.minOrderQty, 10) } : {}),
    ...(payload.active != null ? { active: !!payload.active } : {}),
  };

  const { data } = await api.post(`/api/supplier-materials/my`, body);  // 👈 /my (not /mine)
  return data?.data || data;
}
export async function updateSupplierMaterialLink(linkId, payload) {
  const { data } = await api.put(`/api/supplier-materials/my/${linkId}`, payload);
  return data?.data || data;
}
export async function deleteSupplierMaterialLink(linkId) {
  const { data } = await api.delete(`/api/supplier-materials/my/${linkId}`);
  return data?.data || data;
}
/** Supplier supply orders */
export async function listMySupplyOrders({
  page = 1,
  limit = 50,
  status = "",
} = {}) {
  const { data } = await api.get(`/api/supply-orders/mine`, {
    params: { page, limit, status },
  });
  return data.data || [];
}
export async function supplierUpdateSupplyOrderStatus(id, statusOrPayload) {
  const payload =
    typeof statusOrPayload === "string"
      ? { status: statusOrPayload }
      : statusOrPayload || {};
  const { data } = await api.put(
    `/api/supply-orders/${id}/supplier-status`,
    payload
  );
  return data.data || data;
}

/** Payments + receiving */
export async function uploadSupplyAdvanceReceipt(id, { amount, file }) {
  const form = new FormData();
  if (amount != null) form.append("amount", amount);
  if (file) form.append("supplyAdvanceReceipt", file);
  const { data } = await api.post(
    `/api/supply-orders/${id}/payments/advance`,
    form,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
  return data.data || data;
}
export async function uploadSupplyFinalReceipt(id, { amount, file }) {
  const form = new FormData();
  if (amount != null) form.append("amount", amount);
  if (file) form.append("supplyFinalReceipt", file);
  const { data } = await api.post(
    `/api/supply-orders/${id}/payments/final`,
    form,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
  return data.data || data;
}
export async function supplierVerifySupplyPayment(id, kind, verified = true) {
  const { data } = await api.put(
    `/api/supply-orders/${id}/payments/${kind}/verify`,
    { verified }
  ); 
  return data.data || data;
}
export async function receiveSupplyOrder(
  id,
  { qty, receiptId, note, uom, factor } = {}
) {
  const body = { qty: Number(qty) };
  if (receiptId) body.receiptId = receiptId;
  if (note) body.note = note;
  if (uom) body.uom = uom;
  if (factor != null) body.factor = factor;
  const { data } = await api.post(`/api/supply-orders/${id}/receive`, body);
  return data.data || data;
}

// Calendar: supply events
export async function listSupplyCalendar(params = {}) {
  const query = new URLSearchParams(params).toString();
  const { data } = await api.get(`/api/calendar/supply?${query}`);
  return data.events || [];
}

// frontend/src/services/api.js  ✅ FIXED
export async function getMySupplyOrder(id) {
  const { data } = await api.get(`/api/supply-orders/${id}/mine`);
  return data?.data || data;
}

/* =========================
 * Stock Alerts
 * ========================= */
export async function listStockAlerts({ status = "open" } = {}) {
  return fetchJSON(`/api/stock-alerts?status=${encodeURIComponent(status)}`);
}
export async function ackAlert(id) {
  return fetchJSON(`/api/stock-alerts/${id}/ack`, { method: "POST" });
}
export async function snoozeAlert(id, minutes = 60) {
  return fetchJSON(`/api/stock-alerts/${id}/snooze`, {
    method: "POST",
    body: JSON.stringify({ minutes }),
  });
}
export async function resolveAlert(id) {
  return fetchJSON(`/api/stock-alerts/${id}/resolve`, { method: "POST" });
}

// ---- Notifications REST ----
export async function listNotifications({ unread = false, page = 1, limit = 20 } = {}) {
  const resp = await api.get("/api/notifications", { params: { unread, page, limit } });
  return resp.data.data || [];
}

export async function markNotificationRead(id) {
  const resp = await api.patch(`/api/notifications/${id}/read`);
  return resp.data.data;
}

export async function markAllNotificationsRead() {
  const resp = await api.patch("/api/notifications/read-all");
  return resp.data.updated;
}

// ✅ FIXED: use the correct API route (/api/tasks) and keep robust error handling
export async function listAllTasks(params = {}) {
  const token =
    localStorage.getItem("token") || localStorage.getItem("sp_token");
  const qs = new URLSearchParams(params).toString();

  // NOTE: correct route is /api/tasks (not /api/tasks/all)
  const res = await fetch(`${API_BASE}/api/tasks?${qs}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const ct = res.headers.get("content-type") || "";
  const raw = await res.text();

  if (!res.ok) {
    if (ct.includes("application/json")) {
      try {
        const j = JSON.parse(raw);
        throw new Error(j?.message || `HTTP ${res.status} ${res.statusText}`);
      } catch {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
    }
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }

  const json = ct.includes("application/json") ? JSON.parse(raw) : {};
  const { data = [], page = 1, pageSize = 20, total = 0 } = json;
  return { data, page, pageSize, total };
}

// Delete a single notification
export async function deleteNotification(id) {
  // keep as-is if you’re already using a different notifications path elsewhere
  const res = await axios.delete(`/notifications/${id}`);
  return res.data;
}

/* =========================
 * Reports
 * ========================= */
export async function getMonthlyReport({ year, month }) {
  const res = await api.get(`/api/reports/monthly`, { params: { year, month } });
  return res.data?.data;
}
export async function fetchInventoryMonthly(month /* "YYYY-MM" */) {
  const params = month ? { month } : {};
  const { data } = await api.get(`/api/reports/inventory-monthly`, { params });
  return data;
}
export async function fetchPaperBoardOptions() {
  const res = await fetch(`${API_BASE}/api/rawmaterials/paper-board/list`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error(`Failed to load paper/board options`);
  const json = await res.json();
  return json?.data ?? [];
}
// ✅ Correct
export async function fetchSupplyMonthly({ year, month }) {
  const res = await api.get(`/api/supply-reports/monthly`, {
    params: { year, month, format: "json" },
  });
  return res.data;
}

export async function downloadSupplyMonthlyPDF({ year, month }) {
  const res = await api.get(`/api/supply-reports/monthly`, {
    params: { year, month, format: "pdf" },
    responseType: "blob",
  });
  const blob = new Blob([res.data], { type: "application/pdf" });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `SupplyMonthly_${year}-${String(month).padStart(2, "0")}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}
