// src/app/redirectByRole.js
function normalizeRole(s) {
  if (!s) return "";
  // trim → lowercase → remove non letters/_ → collapse spaces/hyphens to underscore
  const t = String(s).trim().toLowerCase().replace(/[\s-]+/g, "_");
  // fix common camelCase values that turn into 'ordermanager'
  if (t === "ordermanager") return "order_manager";
  if (t === "inventorymanager") return "inventory_manager";
  return t.replace(/[^a-z_]/g, "");
}

export function canonicalRole(s) {
  return normalizeRole(s);
}

export function pathForRole(primary, roles = []) {
  const p = canonicalRole(primary);

  switch (p) {
    case "owner":
      return "/owner";
    case "order_manager":
      return "/order-manager";
    case "inventory_manager":
      return "/inventory";
    case "supplier":
      return "/supplier";
    case "designer":
    case "worker":
      return "/work";
    case "delivery":
      return "/delivery";
    case "customer":
      return "/customer";
    default: {
      // fallback: try roles array
      const any = (roles || []).map(canonicalRole);
      if (any.includes("customer")) return "/customer";
      return "/";
    }
  }
}
