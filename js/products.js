// Product list, filters, search, sort and product page.
// All data comes from js/api.js — this file never fetches or reads storage.
import { api, totalStock } from "./api.js";
import { t, pick, formatPrice, escapeHtml } from "./i18n.js";

const CATEGORY_NAMES = {
  makeup: { ar: "ميكب", en: "Makeup" },
  accessories: { ar: "إكسسوارات", en: "Accessories" },
  gifts: { ar: "هدايا", en: "Gifts" },
};
export function categoryName(cat, lang) {
  return (CATEGORY_NAMES[cat] && CATEGORY_NAMES[cat][lang]) || cat;
}

// One product card (used on home, shop and similar-products rows).
export function productCard(p, lang) {
  const stock = totalStock(p);
  const badge = p.badge === "sale" ? `<span class="badge badge-sale">خصم</span>`
    : p.badge === "new" ? `<span class="badge badge-new">جديد</span>` : "";
  return `
  <article class="product-card">
    <a href="#/product/${p.id}" class="product-media">
      <img src="${escapeHtml(p.image)}" alt="${escapeHtml(pick(p, "name"))}" loading="lazy">
      ${badge}
      ${stock === 0 ? `<span class="badge badge-out">${escapeHtml(t("outOfStock"))}</span>` : ""}
    </a>
    <div class="product-body">
      <span class="product-cat">${escapeHtml(categoryName(p.category, lang))}</span>
      <h3><a href="#/product/${p.id}">${escapeHtml(pick(p, "name"))}</a></h3>
      <p class="product-price">
        ${formatPrice(p.price)}
        ${p.oldPrice ? `<del>${formatPrice(p.oldPrice)}</del>` : ""}
      </p>
      <div class="product-actions">
        <button class="btn btn-primary btn-block" data-add-cart="${p.id}" ${stock === 0 ? "disabled" : ""}>${escapeHtml(t("addToCart"))}</button>
        <button class="btn btn-icon" data-wishlist="${p.id}" aria-label="wishlist" title="المفضلة">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7.5-4.7-9.5-9C1 8.5 3 5 6.5 5c2 0 3.5 1 4.5 2.5C12 6 13.5 5 15.5 5 19 5 21 8.5 20.5 12c-1 4.3-8.5 9-8.5 9z"/></svg>
        </button>
      </div>
    </div>
  </article>`;
}

// Shop page: search + category/audience/occasion filters + sort.
export async function renderShop(container, params = {}) {
  const storefront = await api.getStorefront();
  const lang = params.lang || "ar";
  const filters = {
    category: params.category || "",
    audience: params.audience || "",
    occasion: params.occasion || "",
    query: params.query || "",
    sort: params.sort || "",
  };
  const products = await api.listProducts(filters);
  const catBtn = (value, label) => `<button class="chip ${filters.category === value ? "active" : ""}" data-filter-category="${value}">${label}</button>`;
  container.innerHTML = `
  <section class="page-head">
    <h1>${escapeHtml(t("shop"))}</h1>
    <p class="muted">${products.length} منتج — أسعار تجريبية (ديمو)</p>
  </section>
  <div class="filters">
    <input type="search" id="shop-search" placeholder="${escapeHtml(t("searchPlaceholder"))}" value="${escapeHtml(filters.query)}" aria-label="search">
    <div class="chip-row">
      ${catBtn("", "الكل")}
      ${catBtn("makeup", "ميكب")}
      ${catBtn("accessories", "إكسسوارات")}
      ${catBtn("gifts", "هدايا")}
    </div>
    <div class="chip-row">
      <select id="shop-audience" aria-label="audience">
        <option value="">كل الأشخاص</option>
        <option value="her" ${filters.audience === "her" ? "selected" : ""}>لها</option>
        <option value="him" ${filters.audience === "him" ? "selected" : ""}>له</option>
        <option value="kids" ${filters.audience === "kids" ? "selected" : ""}>للأطفال</option>
      </select>
      <select id="shop-occasion" aria-label="occasion">
        <option value="">كل المناسبات</option>
        ${["birthday", "engagement", "wedding", "valentine", "mothers", "graduation"].map((o) => `<option value="${o}" ${filters.occasion === o ? "selected" : ""}>${o}</option>`).join("")}
      </select>
      <select id="shop-sort" aria-label="sort">
        <option value="">ترتيب افتراضي</option>
        <option value="price-asc" ${filters.sort === "price-asc" ? "selected" : ""}>السعر: من الأقل</option>
        <option value="price-desc" ${filters.sort === "price-desc" ? "selected" : ""}>السعر: من الأعلى</option>
        <option value="newest" ${filters.sort === "newest" ? "selected" : ""}>الأحدث</option>
      </select>
    </div>
  </div>
  <div class="product-grid">
    ${products.length ? products.map((p) => productCard(p, lang)).join("") : `<p class="muted">لا توجد منتجات مطابقة.</p>`}
  </div>`;
  // Wire the controls: every change re-renders through the router (main.js).
  const rerender = (patch) => window.dispatchEvent(new CustomEvent("antika:shop-filter", { detail: { ...filters, ...patch } }));
  container.querySelector("#shop-search").addEventListener("change", (e) => rerender({ query: e.target.value }));
  container.querySelectorAll("[data-filter-category]").forEach((b) => b.addEventListener("click", () => rerender({ category: b.dataset.filterCategory })));
  container.querySelector("#shop-audience").addEventListener("change", (e) => rerender({ audience: e.target.value }));
  container.querySelector("#shop-occasion").addEventListener("change", (e) => rerender({ occasion: e.target.value }));
  container.querySelector("#shop-sort").addEventListener("change", (e) => rerender({ sort: e.target.value }));
}

// Product detail page: gallery, variants, stock, reviews, similar products.
export async function renderProduct(container, id, lang) {
  const { product: p, reviews, similar } = await api.getProduct(id);
  const stock = totalStock(p);
  const wishlist = await api.getWishlist();
  container.innerHTML = `
  <section class="product-detail">
    <div class="product-detail-media">
      <img src="${escapeHtml(p.image)}" alt="${escapeHtml(pick(p, "name"))}">
    </div>
    <div class="product-detail-body">
      <span class="product-cat">${escapeHtml(categoryName(p.category, lang))}</span>
      <h1>${escapeHtml(pick(p, "name"))}</h1>
      <p class="product-price large">${formatPrice(p.price)} ${p.oldPrice ? `<del>${formatPrice(p.oldPrice)}</del>` : ""}</p>
      <p>${escapeHtml(pick(p, "desc"))}</p>
      <label class="field"><span>الاختيار</span>
        <select id="product-variant">${(p.variants || []).map((v) => `<option>${escapeHtml(v)}</option>`).join("")}</select>
      </label>
      <p class="stock-line">${stock === 0 ? "نفدت الكمية" : `متوفر: ${stock} قطعة (جمصة البلد: ${p.stockBalad} — جمصة المصيف: ${p.stockMasif})`}</p>
      <div class="product-actions">
        <button class="btn btn-primary" data-add-cart="${p.id}" ${stock === 0 ? "disabled" : ""}>${escapeHtml(t("addToCart"))}</button>
        <button class="btn btn-outline" data-wishlist="${p.id}">${wishlist.includes(p.id) ? "في المفضلة ✓" : "أضيفي للمفضلة"}</button>
      </div>
      ${stock === 0 ? `
      <form id="notify-form" class="notify-form">
        <input type="tel" name="phone" placeholder="رقم موبايلك (01xxxxxxxxx)" required dir="ltr">
        <button class="btn btn-outline" type="submit">أعلميني لما يتوفر</button>
      </form>` : ""}
      <p class="muted small">الدفع عند الاستلام • الاستلام من الفرع مجاني • الشحن مجاني فوق ٥٠٠ ج داخل جمصة</p>
    </div>
  </section>
  <section>
    <h2>آراء العملاء</h2>
    ${reviews.length ? reviews.map((r) => `<blockquote class="review"><strong>${escapeHtml(r.name)}</strong> — ${"★".repeat(r.rating)}<br>${escapeHtml(r.text)}</blockquote>`).join("") : `<p class="muted">لا توجد آراء معتمدة بعد لهذا المنتج.</p>`}
    <form id="review-form" class="card-form">
      <h3>اكتبي رأيك</h3>
      <input name="name" placeholder="اسمك" required>
      <select name="rating" required><option value="5">٥ نجوم</option><option value="4">٤ نجوم</option><option value="3">٣ نجوم</option><option value="2">نجمتان</option><option value="1">نجمة</option></select>
      <textarea name="text" placeholder="رأيك في المنتج" required></textarea>
      <button class="btn btn-primary" type="submit">إرسال الرأي (بانتظار اعتماد الأدمن)</button>
    </form>
  </section>
  <section>
    <h2>منتجات مشابهة</h2>
    <div class="product-grid">${similar.map((s) => productCard(s, lang)).join("")}</div>
  </section>`;
  const notifyForm = container.querySelector("#notify-form");
  if (notifyForm) notifyForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try { await api.notifyMe({ productId: p.id, phone: new FormData(notifyForm).get("phone") }); alert("تمام! هنبلغك أول ما يتوفر."); }
    catch (err) { alert(err.message); }
  });
  container.querySelector("#review-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    try { await api.submitReview({ productId: p.id, rating: data.rating, name: data.name, text: data.text }); alert("شكراً! رأيك بانتظار اعتماد الأدمن."); e.target.reset(); }
    catch (err) { alert(err.message); }
  });
}
