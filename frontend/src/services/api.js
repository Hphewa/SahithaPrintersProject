import axios from "axios";

/* =========================
 * Base axios instance
 * ========================= */
export const API_BASE =
  process.env.REACT_APP_API_BASE_URL || "http://localhost:5000";

const api = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
});
// after creating the axios instance `api = axios.create(...)`
api.interceptors.request.use((config) => {
  // adjust key to whatever you store – token, sp_token, etc.
  const token = localStorage.getItem("token") || localStorage.getItem("sp_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});


export default api;

/* =========================
 * Auth / Session helpers
 * ========================= */

/** Read and parse the saved user (set this at login). */
export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("sp_user") || "null");
  } catch {
    return null;
  }
}

/** Fast, synchronous read of cached customerId (if you only need what's cached). */
export function getCachedCustomerId() {
  return localStorage.getItem("customerId") || "";
}

/**
 * Resolve and cache the logged-in customer's _id.
 * - Returns cached value if present.
 * - Only resolves if user.primary === 'customer'.
 * - Backend route expected: GET /api/users/customers/by-person/:personId
 */
export async function getCurrentCustomerId() {
  const cached = getCachedCustomerId();
  if (cached) return cached;

  const u = getCurrentUser();
  if (!u || (u.primary || "").toLowerCase() !== "customer") return null;

  const { data } = await api.get(`/api/users/customers/by-person/${u.person_id}`);

  // Accept a few possible backend shapes
  const id =
    data?._id ??
    data?.data?._id ??
    data?.customer?._id ??
    null;

  if (id) localStorage.setItem("customerId", id);
  return id;
}


/* =========================
 * Workers
 * ========================= */

/**
 * Fetch list of workers (Admin/Owner).
 * - Expected backend shape: { page, limit, total, pages, items }
 */
export async function fetchWorkers(page = 1, limit = 50) {
  const { data } = await api.get(`/api/users/workers?page=${page}&limit=${limit}`);
  return data.items || [];
}

/** Fetch a single worker by ID */
export async function fetchWorker(id) {
  const { data } = await api.get(`/api/users/workers/${id}`);
  return data.worker || data.data || data;
}

/* =========================
 * RAW MATERIALS (NEW)
 * ========================= */

/**
 * Create a raw material.
 * payload: {
 *   name, category, description, uom,
 *   quantity, reorderLevel, brand, createdBy
 * }
 * Backend: POST /api/rawmaterials
 */
export async function createRawMaterial(payload) {
  const { data } = await api.post(`/api/rawmaterials`, payload);
  // backend returns { ok, data } – pass through
  return data;
}

/**
 * List raw materials.
 * Backend: GET /api/rawmaterials
 */
export async function listRawMaterials() {
  const { data } = await api.get(`/api/rawmaterials`);
  // backend returns { ok, data: [] }
  return data;
}
export async function getRawMaterial(id) {
  const { data } = await api.get(`/api/rawmaterials/${id}`);
  return data; // { ok, data }
}

export async function updateRawMaterial(id, payload) {
  const { data } = await api.put(`/api/rawmaterials/${id}`, payload);
  return data; // { ok, data } or { ok:false, errors }
}
export async function deleteRawMaterial(id) {
  const { data } = await api.delete(`/api/rawmaterials/${id}`);
  return data; // { ok: true, deleted: 1, id }
}


/* =========================
 * Products
 * ========================= */
export async function createProduct(payload) {
  // payload should already have numbers (not strings) where needed
  const { data } = await api.post(`/api/products`, payload);
  // backend returns { message, productId }; return it for UI messages / navigation
  return data;
}



// add below your other exports
export async function uploadProductImage(productId, file, alt = "") {
  const form = new FormData();
  form.append("image", file);
  if (alt) form.append("alt", alt);

  const { data } = await api.post(`/api/products/${productId}/images`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.image; // { _id, product, url, alt, ... }
}

/**
 * Admin list.
 * Expected backend shape: { page, limit, total, pages, items } (or { data: [] })
 */
export async function fetchProducts(page = 1, limit = 50) {
  const { data } = await api.get(`/api/products?page=${page}&limit=${limit}`);
  return data.items || data.data || [];
}

/** Admin detail (normalize common shapes) */
export async function fetchProduct(id) {
  const { data } = await api.get(`/api/products/${id}`);
  // Normalize common shapes so UI code can rely on the same keys
  return {
    product: data.product || data.data?.product || data, // fallback to raw
    papers: data.papers || data.productPapers || data.data?.papers || [],
    sizes: data.sizes || data.productSizes || data.data?.sizes || [],
    images: data.images || data.data?.images || [],
  };
}

/** Optional: public/customer product catalog (if you exposed these routes) */
export async function fetchProductsForCustomer() {
  const { data } = await api.get(`/api/products/customer`);
  return data.data || data.items || [];
}

export async function fetchProductForCustomer(id) {
  const { data } = await api.get(`/api/products/customer/${id}`);
  return data.data || data.product || data || null;
}

/* =========================
 * Quotations
 * ========================= */

/**
 * Get all quotations for a customer.
 * - Defaults to the cached customerId; pass one explicitly to override.
 * Backend: GET /api/quotations/by-customer/:customerId
 */
export async function fetchQuotationsByCustomer(
  customerId = getCachedCustomerId()
) {
  if (!customerId) throw new Error("Missing customerId");
  const { data } = await api.get(`/api/quotations/by-customer/${customerId}`);
  return data.data || data.items || [];
}

/** Get a single quotation (populated). Backend: GET /api/quotations/:id */
export async function fetchQuotation(id) {
  const { data } = await api.get(`/api/quotations/${id}`);
  return data.data || data.quotation || data || null;
}

/**
 * Create a quotation.
 * - payload: { customerId, productId, quantity, paperTypeId?, sizeId?, colorMode?, sides?, needDate?, comments? }
 * - designFile: optional File/Blob; if provided we send multipart/form-data
 * Backend: POST /api/quotations
 */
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
  } else {
    const { data } = await api.post(`/api/quotations`, payload);
    return data.data || data.quotation || null;
  }
}

/** Update status (e.g., accept/reject). Backend: PUT /api/quotations/:id/status */
export async function updateQuotationStatus(id, status) {
  const { data } = await api.put(`/api/quotations/${id}/status`, { status });
  return data.data || data.quotation || null;
}

/** Delete a quotation (if allowed). Backend: DELETE /api/quotations/:id */
export async function deleteQuotation(id) {
  const { data } = await api.delete(`/api/quotations/${id}`);
  // Support either { deleted: 1 } or { success: true }
  return data.deleted ?? (data.success ? 1 : 0);
}


/**  customer updater */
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
  } else {
    const { data } = await api.put(`/api/quotations/${id}`, payload);
    return data.data || data;
  }
}



// ---- Order manager quotation helpers ----
export async function listQuotations({ page = 1, limit = 100, status = "" } = {}) {
  const { data } = await api.get("/api/quotations", { params: { page, limit, status } });
  return data?.data || data?.items || [];
}

export async function getQuotation(id) {
  const { data } = await api.get(`/api/quotations/${id}`); // backend returns { data: q }
  return data?.data || data; // unwrap for safety
}

/**
 * Update quotation from order-manager:
 * - If payload has finalPrice/managerNote -> PUT /:id/price
 * - If payload has status                 -> PUT /:id/status
 * Returns the last updated record.
 */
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



/* =========================
 * Orders
 * ========================= */

export async function getBankAccounts() {
  const { data } = await api.get("/api/orders/bank-accounts");
  return data.data || [];
}

/** Create order from accepted quotation (multipart) */
export async function createOrder({
  quotationId,
  deliveryMode,
  deliveryAddress,
  advanceAmount,
  advanceReceipt,   // File
}) {
  const form = new FormData();
  form.append("quotationId", quotationId);
  form.append("deliveryMode", deliveryMode);
  if (deliveryMode === "delivery") form.append("deliveryAddress", deliveryAddress || "");
  if (advanceAmount != null) form.append("advanceAmount", advanceAmount);
  if (advanceReceipt) form.append("advanceReceipt", advanceReceipt);

  const { data } = await api.post("/api/orders", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.data || data;
}

/** List orders (manager or by-customer if you pass customerId) */
export async function listOrders({ page = 1, limit = 50, status = "", customerId = "" } = {}) {
  const { data } = await api.get("/api/orders", {
    params: { page, limit, status, customerId }
  });
  return data.data || [];
}

/** Get single order */
export async function getOrder(id) {
  const { data } = await api.get(`/api/orders/${id}`);
  return data.data || data;
}

/** Manager: change status / set ETA / note */
export async function updateOrderStatus(id, { nextStatus, etaDate, managerNote }) {
  const { data } = await api.put(`/api/orders/${id}/status`, { nextStatus, etaDate, managerNote });
  return data.data || data;
}

/** Customer: upload final receipt when ready (multipart) */
export async function uploadFinalReceipt(id, { amount, file }) {
  const form = new FormData();
  if (amount != null) form.append("amount", amount);
  if (file) form.append("finalReceipt", file);
  const { data } = await api.put(`/api/orders/${id}/final-payment`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.data || data;
}

/** Manager: verify advance/final payment */
export async function verifyOrderPayment(id, { kind, verified }) {
  const { data } = await api.put(`/api/orders/${id}/verify-payment`, { kind, verified });
  return data.data || data;
}


/* =========================
 * PRODUCTS (AXIOS ONLY)
 * ========================= */


// List products (paged)
export async function getProducts({ page = 1, limit = 20 } = {}) {
  const { data } = await api.get(`/api/products`, { params: { page, limit } });
  return data; // { page, limit, total, pages, items }
}

// Get single product (with papers/sizes/images)
export async function getProduct(id) {
  const { data } = await api.get(`/api/products/${id}`);
  return data; // { product, papers, sizes, images }
}

// Update product (and optionally replace child arrays)
export async function updateProduct(id, body) {
  const { data } = await api.put(`/api/products/${id}`, body);
  return data;
}

// Delete product (and children)
export async function deleteProduct(id) {
  const { data } = await api.delete(`/api/products/${id}`);
  return data;
}




export async function suppliersForMaterial(materialId) {
  const { data } = await api.get(`/api/supply-orders/suppliers-for/${materialId}`);
  return data.data || [];
}

// Create a supply order
export async function createSupplyOrder({ materialId, supplierId, quantity, needDate, note }) {
  const payload = { materialId, supplierId, quantity, note };
  if (needDate) payload.needDate = needDate; // expects ISO (yyyy-mm-dd is fine)
  const { data } = await api.post(`/api/supply-orders`, payload);
  return data.data || data;
}

// (optional) list orders
export async function listSupplyOrders({ page = 1, limit = 50 } = {}) {
  const { data } = await api.get(`/api/supply-orders`, { params: { page, limit } });
  return data.data || [];
}

// --- Supply Orders (inventory) ---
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


// Supplier — list MY linked materials (supplier role)
export async function listMySupplierMaterials() {
  const { data } = await api.get(`/api/supplier-materials/my`);
  return data.data || [];
}

// Supplier: list only my supply orders
export async function listMySupplyOrders({ page = 1, limit = 50, status = "" } = {}) {
  const { data } = await api.get(`/api/supply-orders/mine`, {
    params: { page, limit, status }
  });
  return data.data || [];
}

// Supplier: update my order status (and/or ETA)
// - Accepts either a string status or an object { status?, etaDate? }
export async function supplierUpdateSupplyOrderStatus(id, statusOrPayload) {
  const payload =
    typeof statusOrPayload === "string"
      ? { status: statusOrPayload }
      : statusOrPayload || {};
  const { data } = await api.put(`/api/supply-orders/${id}/supplier-status`, payload);
  return data.data || data;
}

export async function receiveSupplyOrder(id, { qty, receiptId, note, uom, factor } = {}) {
  const body = { qty: Number(qty) };
  if (receiptId) body.receiptId = receiptId;
  if (note) body.note = note;
  if (uom) body.uom = uom;
  if (factor != null) body.factor = factor;
  const { data } = await api.post(`/api/supply-orders/${id}/receive`, body);
  return data.data || data;
}

