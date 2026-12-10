// Antika Store — THE ONLY data layer.
// Every screen in this project talks to data ONLY through this file.
// No other file may call fetch() or touch localStorage (grep to verify).
//
// Two modes, switched in ONE place (js/config.js):
//  - Demo: data comes from data/*.json; demo orders/settings live in
//    localStorage under keys starting with "antika_demo_" and only exist
//    to preview the screens. Admin login here is a SIMULATION, not security.
//  - API: the same functions call YOUR backend at API_BASE_URL.
//    The endpoint table lives in README.md — edit it to match your backend.
import { CONFIG } from "./config.js";

// Error type every API function throws: { status, code, message }.
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const DEMO_PREFIX = "antika_demo_v1_";
const ADMIN_SESSION_KEY = `${DEMO_PREFIX}admin_session`;
const AUTH_TOKEN_KEY = `${DEMO_PREFIX}auth_token`;

// ---- localStorage helpers (Demo mode only, and only in this file) ----
function readDemo(key, fallback) {
  try {
    const raw = localStorage.getItem(DEMO_PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
function writeDemo(key, value) {
  localStorage.setItem(DEMO_PREFIX + key, JSON.stringify(value));
}
function removeDemo(key) { localStorage.removeItem(DEMO_PREFIX + key); }

// ---- generic HTTP helper (API mode only, and only in this file) ----
async function apiRequest(path, { method = "GET", body = null, auth = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(CONFIG.API_BASE_URL + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : null,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, data.code || "API_ERROR", data.message || `Request failed (${res.status})`);
  }
  return data;
}

// ---- demo catalog: loaded once from data/*.json, overrides in localStorage ----
let catalogCache = null;
async function loadCatalog() {
  if (catalogCache) return catalogCache;
  const [productsRes, settingsRes] = await Promise.all([
    fetch("data/products.json"),
    fetch("data/settings.json"),
  ]);
  if (!productsRes.ok || !settingsRes.ok) {
    throw new ApiError(500, "CATALOG_LOAD_FAILED", "Could not load the demo catalog (data/*.json).");
  }
  const productsDoc = await productsRes.json();
  const settings = await settingsRes.json();
  const productOverrides = readDemo("products", null);
  const settingsOverrides = readDemo("settings", null);
  catalogCache = {
    products: productOverrides || productsDoc.products,
    settings: settingsOverrides || settings,
  };
  return catalogCache;
}
// Demo orders / reviews / returns (localStorage only, Demo mode).
function demoOrders() { return readDemo("orders", []); }
function saveDemoOrders(list) { writeDemo("orders", list); }
function demoReviews() { return readDemo("reviews", []); }
function demoReturns() { return readDemo("returns", []); }
function demoCarts() { return readDemo("carts", []); }

// Generate a random 128-bit tracking token (32 hex chars). Server-side in
// the real backend; here it is generated in api.js, never in a screen.
function generateTrackingToken() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Normalise an Egyptian phone number for comparison ("0100..." form).
export function normalizePhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("20")) return "0" + digits.slice(2);
  if (digits.length === 10 && digits.startsWith("1")) return "0" + digits;
  return digits;
}
function isValidEgyptianPhone(phone) {
  return /^01[0-9]{9}$/.test(normalizePhone(phone));
}

// Find a product in the demo catalog by id.
function findProduct(catalog, id) {
  return catalog.products.find((p) => p.id === Number(id));
}
// Total stock of a product (both branches).
export function totalStock(product) {
  return (product.stockBalad || 0) + (product.stockMasif || 0);
}

// Price a cart. Same rules in both modes; in API mode the backend prices it.
function priceCart(catalog, items, options = {}) {
  const settings = catalog.settings;
  const detailed = items.map((item) => {
    const product = findProduct(catalog, item.productId);
    if (!product) throw new ApiError(400, "PRODUCT_NOT_FOUND", `Product ${item.productId} not found.`);
    return { ...item, product, lineTotal: product.price * item.qty };
  });
  const subtotal = detailed.reduce((sum, line) => sum + line.lineTotal, 0);
  const totalWeight = detailed.reduce((sum, line) => sum + (line.product.weight || 0) * line.qty, 0);

  // Bundle offer: makeup — buy 2, get the 3rd (cheapest) free.
  let bundleDiscount = 0;
  if (settings.bundleEnabled) {
    const makeupUnits = [];
    detailed.forEach((line) => {
      if (line.product.category === settings.bundleCategory) {
        for (let i = 0; i < line.qty; i++) makeupUnits.push(line.product.price);
      }
    });
    makeupUnits.sort((a, b) => a - b);
    const freeCount = Math.floor(makeupUnits.length / 3);
    bundleDiscount = makeupUnits.slice(0, freeCount).reduce((s, p) => s + p, 0);
  }

  // Free gift: a free mascara on orders over the threshold.
  const freeGift = subtotal - bundleDiscount >= settings.freeGiftThreshold
    ? findProduct(catalog, settings.freeGiftProductId) || null : null;

  // Promo code.
  let promoDiscount = 0;
  let promo = null;
  if (options.promoCode) {
    promo = (settings.promos || []).find((p) => p.code === options.promoCode.toUpperCase() && p.active);
    if (!promo) throw new ApiError(400, "INVALID_PROMO", "Promo code is not valid.");
    if (promo.minTotal && subtotal - bundleDiscount < promo.minTotal) {
      throw new ApiError(400, "PROMO_MIN_TOTAL", `This code needs a minimum order of ${promo.minTotal} EGP.`);
    }
    if (promo.firstOrderOnly && options.phone && demoOrders().some((o) => normalizePhone(o.phone) === normalizePhone(options.phone))) {
      throw new ApiError(400, "PROMO_FIRST_ORDER_ONLY", "This code is for first orders only.");
    }
    promoDiscount = promo.type === "percent"
      ? Math.round(((subtotal - bundleDiscount) * promo.value) / 100)
      : Math.min(promo.value, subtotal - bundleDiscount);
  }

  // Loyalty points: 1 point = 1 EGP, earned 1 point per loyaltyPerEgp EGP.
  const loyaltyBalance = options.phone
    ? demoOrders().filter((o) => normalizePhone(o.phone) === normalizePhone(options.phone))
      .reduce((s, o) => s + (o.loyaltyEarned || 0) - (o.loyaltyUsed || 0), 0) : 0;
  let loyaltyUsed = 0;
  if (options.useLoyalty && options.phone) {
    loyaltyUsed = Math.min(loyaltyBalance, Math.max(0, subtotal - bundleDiscount - promoDiscount));
  }
  const loyaltyEarned = Math.floor(Math.max(0, subtotal - bundleDiscount - promoDiscount - loyaltyUsed) / (settings.loyaltyPerEgp || 20));

  // Shipping.
  let shippingFee = 0;
  if (options.fulfillment === "pickup") {
    shippingFee = 0;
  } else if (options.zoneId) {
    const zone = (settings.zones || []).find((z) => z.id === Number(options.zoneId) && z.active);
    if (!zone) throw new ApiError(400, "INVALID_ZONE", "Please choose a delivery zone.");
    shippingFee = zone.fee + Math.ceil(totalWeight) * (zone.perKg || 0);
    const isGamasa = zone.id === 1 || zone.id === 2;
    if (isGamasa && subtotal - bundleDiscount - promoDiscount >= settings.freeShippingAbove) shippingFee = 0;
  }
  const giftWrapFee = options.giftWrap ? settings.giftWrapFee : 0;
  const total = Math.max(0, subtotal - bundleDiscount - promoDiscount - loyaltyUsed + shippingFee + giftWrapFee);
  return {
    items: detailed, subtotal, bundleDiscount, promoDiscount, promo: promo ? promo.code : null,
    loyaltyUsed, loyaltyBalance, loyaltyEarned, shippingFee, giftWrapFee, freeGift,
    total, totalWeight,
  };
}

export const api = {
  // Is the frontend running in Demo mode?
  isDemo() { return CONFIG.MODE !== "api"; },
  mode() { return CONFIG.MODE === "api" ? "api" : "demo"; },

  // ---- storefront ----
  async getStorefront() {
    if (this.isDemo()) {
      const catalog = await loadCatalog();
      return {
        settings: catalog.settings,
        products: catalog.products.filter((p) => p.active),
        zones: catalog.settings.zones,
        faqs: catalog.settings.faqs,
        banners: catalog.settings.banners,
        posts: catalog.settings.posts,
        promos: catalog.settings.promos,
        reviews: demoReviews().filter((r) => r.approved),
      };
    }
    return apiRequest("/api/storefront");
  },
  async listProducts(filters = {}) {
    if (this.isDemo()) {
      const catalog = await loadCatalog();
      let list = catalog.products.filter((p) => p.active);
      if (filters.category) list = list.filter((p) => p.category === filters.category);
      if (filters.audience && filters.audience !== "all") list = list.filter((p) => p.audience === filters.audience || p.audience === "all");
      if (filters.occasion) list = list.filter((p) => (p.occasions || []).includes(filters.occasion));
      if (filters.query) {
        const q = filters.query.trim().toLowerCase();
        list = list.filter((p) => (p.nameAr + " " + p.nameEn + " " + p.descAr).toLowerCase().includes(q));
      }
      if (filters.onlyInStock) list = list.filter((p) => totalStock(p) > 0);
      if (filters.sort === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
      if (filters.sort === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
      if (filters.sort === "newest") list = [...list].sort((a, b) => b.id - a.id);
      return list;
    }
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) params.set(k, v); });
    return apiRequest(`/api/products?${params.toString()}`);
  },
  async getProduct(id) {
    if (this.isDemo()) {
      const catalog = await loadCatalog();
      const product = findProduct(catalog, id);
      if (!product) throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product not found.");
      const similar = catalog.products.filter((p) => p.category === product.category && p.id !== product.id && p.active).slice(0, 4);
      return { product, reviews: demoReviews().filter((r) => r.productId === product.id && r.approved), similar };
    }
    return apiRequest(`/api/products/${id}`);
  },

  // ---- cart / wishlist / gift box (Demo: localStorage via this file only) ----
  async getCart() { return this.isDemo() ? readDemo("cart", []) : apiRequest("/api/cart"); },
  async setCart(items) {
    if (this.isDemo()) { writeDemo("cart", items); return items; }
    return apiRequest("/api/cart", { method: "PUT", body: { items } });
  },
  async clearCart() { return this.setCart([]); },
  async getWishlist() { return this.isDemo() ? readDemo("wishlist", []) : apiRequest("/api/wishlist"); },
  async setWishlist(ids) {
    if (this.isDemo()) { writeDemo("wishlist", ids); return ids; }
    return apiRequest("/api/wishlist", { method: "PUT", body: { ids } });
  },
  async getGiftBox() { return this.isDemo() ? readDemo("giftbox", []) : apiRequest("/api/giftbox"); },
  async setGiftBox(items) {
    if (this.isDemo()) { writeDemo("giftbox", items); return items; }
    return apiRequest("/api/giftbox", { method: "PUT", body: { items } });
  },

  // ---- pricing & orders ----
  async quote(input) {
    if (this.isDemo()) {
      const catalog = await loadCatalog();
      return priceCart(catalog, input.items || [], input);
    }
    return apiRequest("/api/quote", { method: "POST", body: input });
  },
  async placeOrder(input) {
    if (!this.isDemo()) return apiRequest("/api/orders", { method: "POST", body: input });
    // Demo validation (the real backend must re-validate everything).
    if (!input.customerName || !isValidEgyptianPhone(input.phone)) {
      throw new ApiError(400, "INVALID_INPUT", "Please enter your name and a valid Egyptian mobile number (01xxxxxxxxx).");
    }
    if (!input.items || input.items.length === 0) throw new ApiError(400, "EMPTY_CART", "Your cart is empty.");
    if (input.fulfillment === "delivery" && !input.zoneId) throw new ApiError(400, "INVALID_ZONE", "Please choose a delivery zone.");
    if (input.fulfillment === "pickup" && !input.branch) throw new ApiError(400, "INVALID_BRANCH", "Please choose a pickup branch.");
    const catalog = await loadCatalog();
    const quote = priceCart(catalog, input.items, input);
    // Stock check, then decrement (per branch for pickup, total for delivery).
    quote.items.forEach((line) => {
      const available = input.fulfillment === "pickup"
        ? (input.branch === "masif" ? line.product.stockMasif : line.product.stockBalad)
        : totalStock(line.product);
      if (line.qty > available) {
        throw new ApiError(400, "OUT_OF_STOCK", `"${line.product.nameAr}" is out of stock (only ${available} left).`);
      }
    });
    quote.items.forEach((line) => {
      const product = findProduct(catalog, line.productId);
      if (input.fulfillment === "pickup" && input.branch === "masif") product.stockMasif -= line.qty;
      else if (input.fulfillment === "pickup") product.stockBalad -= line.qty;
      else if (product.stockBalad >= line.qty) product.stockBalad -= line.qty;
      else { const rest = line.qty - product.stockBalad; product.stockBalad = 0; product.stockMasif -= rest; }
    });
    writeDemo("products", catalog.products);
    catalogCache = catalog;
    const orders = demoOrders();
    const seq = (readDemo("seq", 0) || 0) + 1;
    writeDemo("seq", seq);
    const order = {
      code: `ANT-${1000 + seq}`,
      trackingToken: generateTrackingToken(),
      customerName: input.customerName,
      phone: normalizePhone(input.phone),
      address: input.address || "",
      fulfillment: input.fulfillment,
      branch: input.branch || null,
      zoneId: input.zoneId || null,
      status: "new",
      items: quote.items.map((l) => ({ productId: l.productId, nameAr: l.product.nameAr, nameEn: l.product.nameEn, image: l.product.image, price: l.product.price, qty: l.qty, variant: l.variant || null })),
      subtotal: quote.subtotal, bundleDiscount: quote.bundleDiscount, promoDiscount: quote.promoDiscount,
      promoCode: quote.promo, loyaltyUsed: quote.loyaltyUsed, loyaltyEarned: quote.loyaltyEarned,
      shippingFee: quote.shippingFee, giftWrapFee: quote.giftWrapFee,
      giftMessage: input.giftMessage || "", giftWrap: !!input.giftWrap,
      freeGift: quote.freeGift ? { id: quote.freeGift.id, nameAr: quote.freeGift.nameAr } : null,
      total: quote.total, notes: input.notes || "", createdAt: new Date().toISOString(),
    };
    orders.push(order);
    saveDemoOrders(orders);
    await this.clearCart();
    return { code: order.code, trackingToken: order.trackingToken, total: order.total, loyaltyEarned: order.loyaltyEarned, order };
  },
  async trackOrder({ code, trackingToken, phone }) {
    if (!this.isDemo()) {
      const params = new URLSearchParams({ code, token: trackingToken, phone: normalizePhone(phone) });
      return apiRequest(`/api/orders/track?${params.toString()}`);
    }
    const order = demoOrders().find((o) => o.code.toUpperCase() === String(code || "").toUpperCase());
    if (!order || order.trackingToken !== trackingToken || normalizePhone(order.phone) !== normalizePhone(phone)) {
      throw new ApiError(404, "ORDER_NOT_FOUND", "Order not found — check the order code, tracking token and phone number.");
    }
    return { order };
  },
  async myOrders({ phone, trackingToken }) {
    if (!this.isDemo()) {
      const params = new URLSearchParams({ phone: normalizePhone(phone), token: trackingToken || "" });
      return apiRequest(`/api/orders?${params.toString()}`);
    }
    const orders = demoOrders().filter((o) => normalizePhone(o.phone) === normalizePhone(phone));
    if (!orders.some((o) => o.trackingToken === trackingToken)) {
      throw new ApiError(403, "TOKEN_REQUIRED", "Enter one of your tracking tokens to view your orders.");
    }
    const loyaltyBalance = orders.reduce((s, o) => s + (o.loyaltyEarned || 0) - (o.loyaltyUsed || 0), 0);
    return { orders: [...orders].reverse(), loyaltyBalance, customerName: orders[0]?.customerName || "" };
  },
  async updateOrder({ code, trackingToken, phone, patch }) {
    if (!this.isDemo()) return apiRequest(`/api/orders/${code}`, { method: "PATCH", body: { trackingToken, phone, ...patch } });
    const orders = demoOrders();
    const order = orders.find((o) => o.code.toUpperCase() === String(code).toUpperCase());
    if (!order || order.trackingToken !== trackingToken || normalizePhone(order.phone) !== normalizePhone(phone)) {
      throw new ApiError(404, "ORDER_NOT_FOUND", "Order not found.");
    }
    if (!["new", "confirmed"].includes(order.status)) {
      throw new ApiError(400, "ORDER_LOCKED", "This order can no longer be edited (preparation started).");
    }
    Object.assign(order, { address: patch.address ?? order.address, branch: patch.branch ?? order.branch, notes: patch.notes ?? order.notes });
    saveDemoOrders(orders);
    return { order };
  },
  async cancelOrder({ code, trackingToken, phone }) {
    if (!this.isDemo()) return apiRequest(`/api/orders/${code}/cancel`, { method: "POST", body: { trackingToken, phone } });
    const orders = demoOrders();
    const order = orders.find((o) => o.code.toUpperCase() === String(code).toUpperCase());
    if (!order || order.trackingToken !== trackingToken || normalizePhone(order.phone) !== normalizePhone(phone)) {
      throw new ApiError(404, "ORDER_NOT_FOUND", "Order not found.");
    }
    if (!["new", "confirmed"].includes(order.status)) {
      throw new ApiError(400, "ORDER_LOCKED", "This order can no longer be cancelled.");
    }
    order.status = "cancelled";
    saveDemoOrders(orders);
    return { order };
  },
  async requestReturn({ code, trackingToken, phone, reason }) {
    if (!this.isDemo()) return apiRequest("/api/returns", { method: "POST", body: { code, trackingToken, phone, reason } });
    const { order } = await this.trackOrder({ code, trackingToken, phone });
    const returns = demoReturns();
    returns.push({ id: returns.length + 1, code: order.code, phone: order.phone, reason, status: "pending", createdAt: new Date().toISOString() });
    writeDemo("returns", returns);
    return { ok: true };
  },
  async submitReview({ productId, orderCode, rating, name, text }) {
    if (!this.isDemo()) return apiRequest("/api/reviews", { method: "POST", body: { productId, orderCode, rating, name, text } });
    const reviews = demoReviews();
    reviews.push({ id: reviews.length + 1, productId: Number(productId), orderCode: orderCode || null, rating: Number(rating), name, text, approved: false, createdAt: new Date().toISOString() });
    writeDemo("reviews", reviews);
    return { ok: true, message: "Your review was received and is waiting for admin approval." };
  },
  async notifyMe({ productId, phone }) {
    if (!this.isDemo()) return apiRequest("/api/notify", { method: "POST", body: { productId, phone } });
    if (!isValidEgyptianPhone(phone)) throw new ApiError(400, "INVALID_INPUT", "Please enter a valid Egyptian mobile number.");
    const list = readDemo("notify", []);
    list.push({ productId: Number(productId), phone: normalizePhone(phone), createdAt: new Date().toISOString() });
    writeDemo("notify", list);
    return { ok: true };
  },
  async saveCartSnapshot({ phone, items }) {
    if (this.isDemo()) {
      const carts = demoCarts();
      carts.push({ phone: normalizePhone(phone), items, createdAt: new Date().toISOString(), converted: false });
      writeDemo("carts", carts);
      return { ok: true };
    }
    return apiRequest("/api/carts", { method: "POST", body: { phone, items } });
  },

  // ---- admin (Demo = simulation; API = real backend check) ----
  async adminLogin({ pin } = {}) {
    if (this.isDemo()) {
      // No PIN is checked here on purpose: Demo admin is a simulation.
      writeDemo("admin_session", { role: "manager", demo: true, at: new Date().toISOString() });
      return { role: "manager", demo: true };
    }
    const data = await apiRequest("/api/admin/login", { method: "POST", body: { pin } });
    localStorage.setItem(AUTH_TOKEN_KEY, data.token);
    return data;
  },
  async adminLogout() {
    if (this.isDemo()) removeDemo("admin_session");
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  },
  isAdmin() {
    return this.isDemo() ? !!readDemo("admin_session", null) : !!localStorage.getItem(AUTH_TOKEN_KEY);
  },
  async adminData() {
    if (!this.isDemo()) return apiRequest("/api/admin/data", { auth: true });
    const catalog = await loadCatalog();
    const orders = demoOrders();
    return {
      settings: catalog.settings,
      products: catalog.products,
      orders,
      promos: catalog.settings.promos,
      zones: catalog.settings.zones,
      faqs: catalog.settings.faqs,
      banners: catalog.settings.banners,
      posts: catalog.settings.posts,
      reviews: demoReviews(),
      returns: demoReturns(),
      carts: demoCarts(),
      customers: orders.reduce((acc, o) => {
        const found = acc.find((c) => c.phone === o.phone);
        if (found) { found.orders += 1; found.total += o.total; }
        else acc.push({ name: o.customerName, phone: o.phone, orders: 1, total: o.total, points: o.loyaltyEarned || 0 });
        return acc;
      }, []),
      staff: [{ id: 1, name: "مديرة المتجر (ديمو)", role: "manager" }],
      stats: {
        revenue: orders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0),
        ordersCount: orders.length,
        newOrders: orders.filter((o) => o.status === "new").length,
        customersCount: new Set(orders.map((o) => o.phone)).size,
        lowStock: catalog.products.filter((p) => totalStock(p) > 0 && totalStock(p) <= (catalog.settings.lowStockThreshold || 5)).length,
      },
    };
  },
  async adminReports() {
    if (!this.isDemo()) return apiRequest("/api/admin/reports", { auth: true });
    const data = await this.adminData();
    const paid = data.orders.filter((o) => o.status !== "cancelled");
    const byProduct = {};
    paid.forEach((o) => o.items.forEach((i) => {
      byProduct[i.nameAr] = byProduct[i.nameAr] || { name: i.nameAr, qty: 0, revenue: 0 };
      byProduct[i.nameAr].qty += i.qty; byProduct[i.nameAr].revenue += i.price * i.qty;
    }));
    return {
      revenue: data.stats.revenue, ordersCount: paid.length,
      shippingFees: paid.reduce((s, o) => s + (o.shippingFee || 0), 0),
      bestProducts: Object.values(byProduct).sort((a, b) => b.revenue - a.revenue).slice(0, 5),
      bestCustomers: [...data.customers].sort((a, b) => b.total - a.total).slice(0, 5),
      note: "Demo reports are computed from demo orders only. Cost price is not in the demo catalog, so net profit needs the backend.",
    };
  },
  async updateOrderStatus({ code, status }) {
    if (!this.isDemo()) return apiRequest(`/api/admin/orders/${code}/status`, { method: "PATCH", body: { status }, auth: true });
    const orders = demoOrders();
    const order = orders.find((o) => o.code === code);
    if (!order) throw new ApiError(404, "ORDER_NOT_FOUND", "Order not found.");
    order.status = status;
    saveDemoOrders(orders);
    return { order };
  },
  async saveProduct(product) {
    if (!this.isDemo()) return apiRequest("/api/admin/products", { method: product.id ? "PUT" : "POST", body: product, auth: true });
    const catalog = await loadCatalog();
    if (product.id) {
      const idx = catalog.products.findIndex((p) => p.id === product.id);
      if (idx >= 0) catalog.products[idx] = { ...catalog.products[idx], ...product };
    } else {
      product.id = Math.max(...catalog.products.map((p) => p.id)) + 1;
      catalog.products.push({ active: true, gallery: [], occasions: [], ...product });
    }
    writeDemo("products", catalog.products);
    catalogCache = catalog;
    return { product };
  },
  async deleteProduct(id) {
    if (!this.isDemo()) return apiRequest(`/api/admin/products/${id}`, { method: "DELETE", auth: true });
    const catalog = await loadCatalog();
    catalog.products = catalog.products.filter((p) => p.id !== Number(id));
    writeDemo("products", catalog.products);
    catalogCache = catalog;
    return { ok: true };
  },
  async savePromo(promo) {
    if (!this.isDemo()) return apiRequest("/api/admin/promos", { method: "POST", body: promo, auth: true });
    const catalog = await loadCatalog();
    const list = catalog.settings.promos || [];
    const idx = list.findIndex((p) => p.code === promo.code);
    if (idx >= 0) list[idx] = { ...list[idx], ...promo }; else list.push(promo);
    catalog.settings.promos = list;
    writeDemo("settings", catalog.settings);
    catalogCache = catalog;
    return { promo };
  },
  async deletePromo(code) {
    if (!this.isDemo()) return apiRequest(`/api/admin/promos/${code}`, { method: "DELETE", auth: true });
    const catalog = await loadCatalog();
    catalog.settings.promos = (catalog.settings.promos || []).filter((p) => p.code !== code);
    writeDemo("settings", catalog.settings);
    catalogCache = catalog;
    return { ok: true };
  },
  async saveZone(zone) {
    if (!this.isDemo()) return apiRequest("/api/admin/zones", { method: "POST", body: zone, auth: true });
    const catalog = await loadCatalog();
    const list = catalog.settings.zones || [];
    const idx = list.findIndex((z) => z.id === zone.id);
    if (idx >= 0) list[idx] = { ...list[idx], ...zone }; else list.push({ ...zone, id: Math.max(...list.map((z) => z.id)) + 1 });
    catalog.settings.zones = list;
    writeDemo("settings", catalog.settings);
    catalogCache = catalog;
    return { zone };
  },
  async saveSettings(settings) {
    if (!this.isDemo()) return apiRequest("/api/admin/settings", { method: "PUT", body: settings, auth: true });
    const catalog = await loadCatalog();
    catalog.settings = { ...catalog.settings, ...settings };
    writeDemo("settings", catalog.settings);
    catalogCache = catalog;
    return { settings: catalog.settings };
  },
  async saveFaq(faq) {
    if (!this.isDemo()) return apiRequest("/api/admin/faqs", { method: "POST", body: faq, auth: true });
    const catalog = await loadCatalog();
    const list = catalog.settings.faqs || [];
    const idx = list.findIndex((f) => f.id === faq.id);
    if (idx >= 0) list[idx] = faq; else list.push({ ...faq, id: Math.max(0, ...list.map((f) => f.id)) + 1 });
    catalog.settings.faqs = list;
    writeDemo("settings", catalog.settings);
    catalogCache = catalog;
    return { faq };
  },
  async moderateReview({ id, action }) {
    if (!this.isDemo()) return apiRequest(`/api/admin/reviews/${id}`, { method: "PATCH", body: { action }, auth: true });
    let reviews = demoReviews();
    if (action === "delete") reviews = reviews.filter((r) => r.id !== id);
    else reviews = reviews.map((r) => (r.id === id ? { ...r, approved: action === "approve" } : r));
    writeDemo("reviews", reviews);
    return { ok: true };
  },
  async updateReturnStatus({ id, status }) {
    if (!this.isDemo()) return apiRequest(`/api/admin/returns/${id}`, { method: "PATCH", body: { status }, auth: true });
    const returns = demoReturns().map((r) => (r.id === id ? { ...r, status } : r));
    writeDemo("returns", returns);
    return { ok: true };
  },
  async exportData() {
    if (!this.isDemo()) return apiRequest("/api/admin/export", { auth: true });
    const data = await this.adminData();
    return data;
  },
  // Reset ONLY the demo data in this browser (used by the admin demo).
  async resetDemo() {
    Object.keys(localStorage).filter((k) => k.startsWith(DEMO_PREFIX)).forEach((k) => localStorage.removeItem(k));
    catalogCache = null;
    return { ok: true };
  },
};
