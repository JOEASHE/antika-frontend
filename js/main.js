// Antika Store — app shell: hash router, header/footer, home page.
// Screens are rendered by feature modules; data only flows via js/api.js.
import { api } from "./api.js";
import { CONFIG } from "./config.js";
import { t, getLang, setLang, pick, formatPrice, escapeHtml } from "./i18n.js";
import { renderShop, renderProduct, productCard } from "./products.js";
import { renderCart, addToCart, changeQty } from "./cart.js";
import { renderCheckout } from "./checkout.js";
import { renderTrack, renderMyOrders } from "./tracking.js";
import { renderWishlist, toggleWishlist } from "./wishlist.js";
import { renderGiftBox } from "./giftbox.js";
import { renderAbout, renderTerms, renderShipping, renderReturns, renderPrivacy, renderFaq, renderBranches, renderOffers, renderBlog } from "./pages.js";
import { renderAdmin } from "./admin.js";

const app = document.getElementById("app");
let shopFilters = {};

// Parse the hash: "#/product/3?code=ANT-1001" -> { path: ["product","3"], query: {...} }
function parseHash() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [pathPart, queryPart] = raw.split("?");
  const path = pathPart ? pathPart.split("/") : [];
  const query = Object.fromEntries(new URLSearchParams(queryPart || ""));
  return { path, query };
}

// Header + footer (footer holds the only admin entry, like the original).
async function renderChrome() {
  const storefront = await api.getStorefront();
  const settings = storefront.settings;
  const cart = await api.getCart();
  const wishlist = await api.getWishlist();
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  document.getElementById("announcement").textContent = pick(settings, "announcement");
  document.getElementById("site-header").innerHTML = `
  <div class="header-inner">
    <a class="brand" href="#/"><img src="assets/images/logo.jpg" alt="Antika — أنتيكا"><span>${escapeHtml(pick(settings, "storeName"))}</span></a>
    <nav class="main-nav" aria-label="main">
      <a href="#/">${escapeHtml(t("home"))}</a>
      <a href="#/shop">${escapeHtml(t("shop"))}</a>
      <a href="#/offers">${escapeHtml(t("offers"))}</a>
      <a href="#/giftbox">${escapeHtml(t("giftBox"))}</a>
      <a href="#/blog">${escapeHtml(t("blog"))}</a>
      <a href="#/about">${escapeHtml(t("about"))}</a>
    </nav>
    <div class="header-actions">
      <button id="lang-toggle" class="btn btn-outline btn-small">${getLang() === "ar" ? "EN" : "عربي"}</button>
      <a class="header-icon" href="#/wishlist" aria-label="wishlist"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7.5-4.7-9.5-9C1 8.5 3 5 6.5 5c2 0 3.5 1 4.5 2.5C12 6 13.5 5 15.5 5 19 5 21 8.5 20.5 12c-1 4.3-8.5 9-8.5 9z"/></svg> <span id="wishlist-count">${wishlist.length}</span></a>
      <a class="header-icon" href="#/cart" aria-label="cart"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 7h12l-1.2 13H7.2L6 7z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/></svg> <span id="cart-count">${cartCount}</span></a>
    </div>
  </div>
  <nav class="mobile-nav" aria-label="mobile">
    <a href="#/">${escapeHtml(t("home"))}</a>
    <a href="#/shop">${escapeHtml(t("shop"))}</a>
    <a href="#/track">${escapeHtml(t("track"))}</a>
    <a href="#/orders">${escapeHtml(t("myOrders"))}</a>
    <a href="#/blog">${escapeHtml(t("blog"))}</a>
  </nav>`;
  document.getElementById("site-footer").innerHTML = `
  <div class="footer-inner">
    <div class="footer-brand">
      <img src="assets/images/logo.jpg" alt="Antika — أنتيكا">
      <p>${escapeHtml(pick(settings, "tagline"))}</p>
      <p class="muted small">ميكب • إكسسوارات • هدايا</p>
    </div>
    <div>
      <h3>عن أنتيكا</h3>
      <a href="#/about">من نحن</a>
      <a href="#/terms">الشروط والأحكام</a>
      <a href="#/privacy">سياسة الخصوصية</a>
      <a href="#/blog">المدونة</a>
      <a href="#/faq">الأسئلة الشائعة</a>
    </div>
    <div>
      <h3>خدمة العملاء</h3>
      <a href="#/track">تتبع الطلب</a>
      <a href="#/orders">طلباتي</a>
      <a href="#/shipping">الشحن والتوصيل</a>
      <a href="#/returns">الاستبدال والاسترجاع</a>
      <a href="#/branches">فروعنا</a>
    </div>
    <div>
      <h3>تواصلي معانا</h3>
      <p>واتساب / تليفون: <a href="tel:${escapeHtml(settings.phoneDisplay)}" dir="ltr">${escapeHtml(settings.phoneDisplay)}</a></p>
      ${settings.branches.map((b) => `<p>${escapeHtml(pick(b, "name"))} — ${escapeHtml(pick(b, "address"))}<br><span class="muted small">${escapeHtml(pick(b, "hours"))}</span></p>`).join("")}
      <button id="footer-admin" class="btn btn-outline btn-small">${escapeHtml(t("admin"))}</button>
    </div>
  </div>
  <p class="footer-note">© 2026 أنتيكا ستور — جميع الأسعار بالجنيه المصري وتشمل الضريبة — الدفع عند الاستلام</p>`;
  document.getElementById("lang-toggle").addEventListener("click", () => {
    setLang(getLang() === "ar" ? "en" : "ar");
    document.documentElement.lang = getLang();
    document.documentElement.dir = getLang() === "ar" ? "rtl" : "ltr";
    route();
  });
  document.getElementById("footer-admin").addEventListener("click", () => { location.hash = "#/admin"; });
}

// Home page: hero, benefits, categories, bestsellers, newest, offers, blog.
async function renderHome() {
  const storefront = await api.getStorefront();
  const settings = storefront.settings;
  const products = await api.listProducts({});
  const bestsellers = products.slice(0, 4);
  const newest = [...products].sort((a, b) => b.id - a.id).slice(0, 4);
  app.innerHTML = `
  <section class="hero">
    <div class="hero-text">
      <h1>${escapeHtml(pick(settings, "heroTitle"))}</h1>
      <p>${escapeHtml(pick(settings, "heroSub"))}</p>
      <div class="btn-row">
        <a class="btn btn-light" href="#/shop">${escapeHtml(t("shopNow"))}</a>
        <a class="btn btn-outline-light" href="#/giftbox">${escapeHtml(t("giftBox"))}</a>
      </div>
    </div>
    <div class="hero-media"><img src="assets/images/hero.jpg" alt="" aria-hidden="true"></div>
  </section>
  <section class="benefits">
    <div><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 8h13v8H1zM14 11h4l3 3v2h-7z"/><circle cx="6" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/></svg> ${escapeHtml(t("freeShipping"))}</div>
    <div><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/></svg> ${escapeHtml(t("cashOnDelivery"))}</div>
    <div><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg> استرجاع خلال ١٤ يوماً</div>
    <div><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg> استلام مجاني من فرعي جمصة</div>
  </section>
  <section>
    <h2>${escapeHtml(t("categories"))}</h2>
    <div class="category-grid">
      <a class="category-card" href="#/shop?category=makeup"><img src="assets/images/p-brushes.jpg" alt="makeup"><span>ميكب</span></a>
      <a class="category-card" href="#/shop?category=accessories"><img src="assets/images/p-necklace.jpg" alt="accessories"><span>إكسسوارات</span></a>
      <a class="category-card" href="#/shop?category=gifts"><img src="assets/images/p-bouquet.jpg" alt="gifts"><span>هدايا</span></a>
    </div>
    <div class="chip-row">
      <a class="chip" href="#/shop?audience=her">لها</a>
      <a class="chip" href="#/shop?audience=him">له</a>
      <a class="chip" href="#/shop?audience=kids">للأطفال</a>
      <a class="chip" href="#/shop?occasion=birthday">عيد ميلاد</a>
      <a class="chip" href="#/shop?occasion=wedding">زفاف</a>
      <a class="chip" href="#/shop?occasion=valentine">عيد حب</a>
    </div>
  </section>
  <section>
    <h2>${escapeHtml(t("bestsellers"))}</h2>
    <div class="product-grid">${bestsellers.map((p) => productCard(p, getLang())).join("")}</div>
  </section>
  <section>
    <h2>${escapeHtml(t("offers"))}</h2>
    <div class="banner-list">
      ${storefront.banners.map((b) => `
      <article class="banner-card">
        <img src="${escapeHtml(b.image)}" alt="${escapeHtml(pick(b, "title"))}">
        <div><h3>${escapeHtml(pick(b, "title"))}</h3><p>${escapeHtml(pick(b, "sub"))}</p></div>
      </article>`).join("")}
    </div>
  </section>
  <section>
    <h2>${escapeHtml(t("newest"))}</h2>
    <div class="product-grid">${newest.map((p) => productCard(p, getLang())).join("")}</div>
  </section>
  <section>
    <h2>من المدونة</h2>
    <div class="blog-grid">
      ${storefront.posts.map((p) => `
      <article class="card blog-card">
        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(pick(p, "title"))}">
        <h3><a href="#/blog/${p.id}">${escapeHtml(pick(p, "title"))}</a></h3>
      </article>`).join("")}
    </div>
  </section>
  <section>
    <h2>الأسئلة الشائعة</h2>
    ${storefront.faqs.slice(0, 3).map((f) => `<details class="faq"><summary>${escapeHtml(pick(f, "q"))}</summary><p>${escapeHtml(pick(f, "a"))}</p></details>`).join("")}
    <p><a href="#/faq">كل الأسئلة الشائعة ←</a></p>
  </section>`;
}

// Route the hash to a screen.
async function route() {
  const { path, query } = parseHash();
  const [page, param] = path;
  const lang = getLang();
  try {
    await renderChrome();
    window.scrollTo(0, 0);
    if (!page || page === "") await renderHome();
    else if (page === "shop") await renderShop(app, { ...shopFilters, ...query, lang });
    else if (page === "product") await renderProduct(app, param, lang);
    else if (page === "cart") await renderCart(app, lang);
    else if (page === "checkout") await renderCheckout(app);
    else if (page === "track") renderTrack(app, query);
    else if (page === "orders") renderMyOrders(app);
    else if (page === "wishlist") await renderWishlist(app, lang);
    else if (page === "giftbox") await renderGiftBox(app);
    else if (page === "offers") await renderOffers(app, lang);
    else if (page === "about") await renderAbout(app, lang);
    else if (page === "terms") await renderTerms(app, lang);
    else if (page === "shipping") await renderShipping(app, lang);
    else if (page === "returns") await renderReturns(app, lang);
    else if (page === "privacy") await renderPrivacy(app, lang);
    else if (page === "faq") await renderFaq(app, lang);
    else if (page === "branches") await renderBranches(app, lang);
    else if (page === "blog") await renderBlog(app, lang, param || null);
    else if (page === "admin") await renderAdmin(app, param || "dashboard");
    else app.innerHTML = `<section class="page-head"><h1>الصفحة غير موجودة</h1><p><a href="#/">العودة للرئيسية</a></p></section>`;
  } catch (err) {
    app.innerHTML = `<section class="page-head"><h1>حصل خطأ</h1><p class="error">${escapeHtml(err.message || err)}</p><p><a href="#/">العودة للرئيسية</a></p></section>`;
  }
}

// Global click handling for add-to-cart / wishlist buttons (event delegation).
document.addEventListener("click", async (e) => {
  const addBtn = e.target.closest("[data-add-cart]");
  if (addBtn) {
    const card = addBtn.closest(".product-detail-body");
    const variant = card?.querySelector("#product-variant")?.value || null;
    await addToCart(addBtn.dataset.addCart, 1, variant);
    addBtn.textContent = "تمت الإضافة ✓";
    setTimeout(() => route(), 400);
    return;
  }
  const wishBtn = e.target.closest("[data-wishlist]");
  if (wishBtn) {
    await toggleWishlist(wishBtn.dataset.wishlist);
    route();
  }
});

// Shop filter changes re-render the shop with the new filters.
window.addEventListener("antika:shop-filter", (e) => {
  shopFilters = e.detail;
  route();
});
window.addEventListener("antika:rerender", () => route());
window.addEventListener("antika:cart-changed", () => renderChrome());
window.addEventListener("hashchange", () => { shopFilters = {}; route(); });

// Floating WhatsApp button appears after scrolling past the hero.
window.addEventListener("scroll", () => {
  const btn = document.getElementById("whatsapp-float");
  if (btn) btn.classList.toggle("visible", window.scrollY > 500);
}, { passive: true });

// Boot: show the demo badge, then route.
document.getElementById("demo-badge").textContent = api.isDemo()
  ? "نسخة تجريبية — بيانات ديمو — وضع Demo (بدون Backend)"
  : `وضع API — ${CONFIG.API_BASE_URL}`;
route();
