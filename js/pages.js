// Static content pages: About, Terms, Shipping, Returns, Privacy, FAQ,
// branches + map, offers, blog. Texts come from data/settings.json via api.
import { api } from "./api.js";
import { pick, escapeHtml } from "./i18n.js";

// Render a simple text page (title + paragraphs from a settings field).
async function renderTextPage(container, field, title, lang) {
  const storefront = await api.getStorefront();
  const text = pick(storefront.settings, field);
  container.innerHTML = `
  <section class="page-head"><h1>${escapeHtml(title)}</h1></section>
  <article class="text-page">${text.split("\n").filter(Boolean).map((line) => `<p>${escapeHtml(line)}</p>`).join("")}</article>`;
}

export const renderAbout = (c, lang) => renderTextPage(c, "about", lang === "en" ? "About Antika" : "من نحن", lang);
export const renderTerms = (c, lang) => renderTextPage(c, "terms", lang === "en" ? "Terms & Conditions" : "الشروط والأحكام", lang);
export const renderShipping = (c, lang) => renderTextPage(c, "shipping", lang === "en" ? "Shipping" : "الشحن والتوصيل", lang);
export const renderReturns = (c, lang) => renderTextPage(c, "returns", lang === "en" ? "Returns & Exchange" : "الاستبدال والاسترجاع", lang);
export const renderPrivacy = (c, lang) => renderTextPage(c, "privacy", lang === "en" ? "Privacy Policy" : "سياسة الخصوصية", lang);

// FAQ page (accordion with <details>).
export async function renderFaq(container, lang) {
  const storefront = await api.getStorefront();
  container.innerHTML = `
  <section class="page-head"><h1>الأسئلة الشائعة</h1></section>
  ${storefront.faqs.map((f) => `<details class="faq"><summary>${escapeHtml(pick(f, "q"))}</summary><p>${escapeHtml(pick(f, "a"))}</p></details>`).join("")}`;
}

// Branches page: both Gamasa branches with address, phone, hours, map link.
export async function renderBranches(container, lang) {
  const storefront = await api.getStorefront();
  container.innerHTML = `
  <section class="page-head"><h1>فروعنا في جمصة</h1><p class="muted">الاستلام من الفرع مجاني — اختاري الفرع الأقرب ليكي عند إتمام الطلب.</p></section>
  <div class="branch-grid">
    ${storefront.settings.branches.map((b) => `
    <article class="card branch-card">
      <h2>${escapeHtml(pick(b, "name"))}</h2>
      <p>${escapeHtml(pick(b, "address"))}</p>
      <p>تليفون: <a href="tel:${escapeHtml(b.phone)}" dir="ltr">${escapeHtml(b.phone)}</a></p>
      <p>المواعيد: ${escapeHtml(pick(b, "hours"))}</p>
      <a class="btn btn-outline" href="${escapeHtml(b.mapUrl)}" target="_blank" rel="noopener">الاتجاهات على الخريطة</a>
    </article>`).join("")}
  </div>`;
}

// Offers page: banners + active promo codes (demo codes, clearly labelled).
export async function renderOffers(container, lang) {
  const storefront = await api.getStorefront();
  container.innerHTML = `
  <section class="page-head"><h1>العروض وأكواد الخصم</h1><p class="muted">أكواد تجريبية (ديمو) — استبدليها بأكواد حقيقية من الأدمن.</p></section>
  <div class="banner-list">
    ${storefront.banners.map((b) => `
    <article class="banner-card">
      <img src="${escapeHtml(b.image)}" alt="${escapeHtml(pick(b, "title"))}">
      <div><h2>${escapeHtml(pick(b, "title"))}</h2><p>${escapeHtml(pick(b, "sub"))}</p></div>
    </article>`).join("")}
  </div>
  <h2>أكواد الخصم</h2>
  <div class="promo-list">
    ${storefront.promos.filter((p) => p.active).map((p) => `
    <div class="card promo-card"><code dir="ltr">${escapeHtml(p.code)}</code><p>${escapeHtml(pick(p, "desc"))}</p></div>`).join("")}
  </div>`;
}

// Blog list + single post.
export async function renderBlog(container, lang, postId = null) {
  const storefront = await api.getStorefront();
  if (postId) {
    const post = storefront.posts.find((p) => p.id === Number(postId));
    if (!post) { container.innerHTML = `<p class="muted">المقال غير موجود.</p>`; return; }
    container.innerHTML = `
    <section class="page-head"><h1>${escapeHtml(pick(post, "title"))}</h1></section>
    <img class="blog-hero" src="${escapeHtml(post.image)}" alt="${escapeHtml(pick(post, "title"))}">
    <article class="text-page">${pick(post, "body").split("\n").filter(Boolean).map((line) => `<p>${escapeHtml(line)}</p>`).join("")}</article>
    <p><a href="#/blog">← كل المقالات</a></p>`;
    return;
  }
  container.innerHTML = `
  <section class="page-head"><h1>المدونة</h1><p class="muted">نصائح ميكب وهدايا من أنتيكا.</p></section>
  <div class="blog-grid">
    ${storefront.posts.map((p) => `
    <article class="card blog-card">
      <img src="${escapeHtml(p.image)}" alt="${escapeHtml(pick(p, "title"))}">
      <h2><a href="#/blog/${p.id}">${escapeHtml(pick(p, "title"))}</a></h2>
    </article>`).join("")}
  </div>`;
}
