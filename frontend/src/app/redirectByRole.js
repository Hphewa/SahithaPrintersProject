export function pathForRole(primary, roles = []) {
  const p = (primary || "").toLowerCase();

  switch (p) {
    case "owner": return "/owner";
    case "order_manager": return "/order-manager";
    case "inventory_manager": return "/inventory";
    case "supplier": return "/supplier";
    case "designer": return "/work";      // adjust if you want separate
    case "worker": return "/work";
    case "delivery": return "/delivery";
    case "customer": return "/customer";
    default:
      // if no primary found, try roles array fallback
      if (roles?.includes("customer")) return "/customer";
      return "/"; // public home
  }
}
