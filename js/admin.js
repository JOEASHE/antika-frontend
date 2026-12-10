// Admin panel (Arabic). In Demo mode this is a SIMULATION, not real
// protection: it opens with one click and all demo data lives in the browser
// store (via js/api.js). In API mode api.adminLogin() checks the PIN on the backend.
// Every admin action goes through js/api.js — this file never fetches.
import { api } from "./api.js";
import { formatPrice, escapeHtml } from "./i18n.js";
import { statusName } from "./tracking.js";

const TABS = [
  ["dashboard", "لوحة التحكم"], ["orders", "الطلبات"], ["products", "المنتجات والمخزون"],
  ["customers", "العملاء"], ["coupons", "الأكواد والعروض"], ["reviews", "الآراء"],
  ["returns", "الاسترجاع"], ["carts", "السلات المتروكة"], ["reports", "التقارير المالية"],
  ["cms", "إدارة المحتوى"], ["staff", "الصلاحيات والموظفين"],
];

// Admin entry point: login screen or the tabbed panel.
export async function renderAdmin(container, tab = "dashboard") {
  if (!api.isAdmin()) {
    container.innerHTML = `
    <section class="page-head"><h1>لوحة تحكم أنتيكا</h1></section>
    <div class="card admin-login">
      ${api.isDemo() ? `
        <p class="demo-warning"><strong>وضع الديمو:</strong> دخول الأدمن هنا محاكاة وليس حماية حقيقية — أي حد يفتح الملف يقدر يدخل. الحماية الحقيقية (PIN + تحقق من السيرفر) من شغل الـBackend.</p>
        <button class="btn btn-primary btn-block" id="demo-admin-enter">دخول تجريبي للوحة التحكم</button>`
      : `
        <form id="admin-login-form" class="card-form">
          <label class="field"><span>PIN الأدمن</span><input name="pin" type="password" inputmode="numeric" required dir="ltr"></label>
          <p class="error" id="admin-login-error" hidden></p>
          <button class="btn btn-primary btn-block" type="submit">دخول</button>
        </form>`}
      <p class="muted small">الدخول من الفوتر (زر «الإدارة») زي النسخة الأصلية.</p>
    </div>`;
    if (api.isDemo()) {
      container.querySelector("#demo-admin-enter").addEventListener("click", async () => {
        await api.adminLogin({});
        window.dispatchEvent(new CustomEvent("antika:rerender"));
      });
    } else {
      container.querySelector("#admin-login-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        try { await api.adminLogin({ pin: new FormData(e.target).get("pin") }); window.dispatchEvent(new CustomEvent("antika:rerender")); }
        catch (err) { const box = container.querySelector("#admin-login-error"); box.textContent = err.message; box.hidden = false; }
      });
    }
    return;
  }
  const data = await api.adminData();
  container.innerHTML = `
  <section class="page-head admin-head">
    <h1>لوحة تحكم أنتيكا ${api.isDemo() ? '<span class="demo-tag">ديمو</span>' : ""}</h1>
    <div class="btn-row">
      <button class="btn btn-outline" id="admin-export">تصدير نسخة احتياطية (JSON)</button>
      <button class="btn btn-outline" id="admin-logout">تسجيل الخروج</button>
    </div>
  </section>
  <nav class="admin-tabs" aria-label="admin tabs">
    ${TABS.map(([id, label]) => `<a href="#/admin/${id}" class="${tab === id ? "active" : ""}">${label}</a>`).join("")}
  </nav>
  <div id="admin-tab-body"></div>`;
  container.querySelector("#admin-logout").addEventListener("click", async () => { await api.adminLogout(); location.hash = "#/"; });
  container.querySelector("#admin-export").addEventListener("click", async () => {
    const dump = await api.exportData();
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "antika-backup.json";
    a.click();
    URL.revokeObjectURL(a.href);
  });
  const body = container.querySelector("#admin-tab-body");
  if (tab === "dashboard") renderDashboard(body, data);
  else if (tab === "orders") renderOrdersTab(body, data);
  else if (tab === "products") renderProductsTab(body, data);
  else if (tab === "customers") renderCustomersTab(body, data);
  else if (tab === "coupons") renderCouponsTab(body, data);
  else if (tab === "reviews") renderReviewsTab(body, data);
  else if (tab === "returns") renderReturnsTab(body, data);
  else if (tab === "carts") renderCartsTab(body, data);
  else if (tab === "reports") await renderReportsTab(body);
  else if (tab === "cms") renderCmsTab(body, data);
  else if (tab === "staff") renderStaffTab(body, data);
}

// Dashboard: live stats from demo orders.
function renderDashboard(body, data) {
  const s = data.stats;
  body.innerHTML = `
  <div class="stat-grid">
    <div class="card stat"><strong>${formatPrice(s.revenue)}</strong><span>إيراد (ديمو)</span></div>
    <div class="card stat"><strong>${s.ordersCount}</strong><span>طلب</span></div>
    <div class="card stat"><strong>${s.newOrders}</strong><span>طلب جديد بانتظار المراجعة</span></div>
    <div class="card stat"><strong>${s.customersCount}</strong><span>عميل</span></div>
    <div class="card stat"><strong>${s.lowStock}</strong><span>منتج مخزونه قليل</span></div>
  </div>
  <h2>أحدث الطلبات</h2>
  ${data.orders.length ? data.orders.slice(-5).reverse().map((o) => `
    <div class="card order-row"><strong>${escapeHtml(o.code)}</strong> — ${escapeHtml(o.customerName)} — ${formatPrice(o.total)} — ${escapeHtml(statusName(o.status))}</div>`).join("") : `<p class="muted">لا توجد طلبات ديمو بعد — جرّبي طلباً من المتجر.</p>`}`;
}

// Orders tab: list + status change.
function renderOrdersTab(body, data) {
  body.innerHTML = `
  <h2>الطلبات (${data.orders.length})</h2>
  ${data.orders.length ? [...data.orders].reverse().map((o) => `
  <article class="card order-card">
    <header><strong>${escapeHtml(o.code)}</strong> — ${escapeHtml(o.customerName)} — <span dir="ltr">${escapeHtml(o.phone)}</span></header>
    <p>${o.items.map((i) => `${escapeHtml(i.nameAr)} × ${i.qty}`).join("، ")} — <strong>${formatPrice(o.total)}</strong></p>
    <p class="muted small">${o.fulfillment === "pickup" ? "استلام من الفرع" : "توصيل"} — ${escapeHtml(statusName(o.status))}</p>
    <label class="field"><span>تغيير الحالة</span>
      <select data-order-status="${escapeHtml(o.code)}">
        ${["new", "confirmed", "preparing", "out", "ready", "delivered", "completed", "cancelled"].map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${statusName(s)}</option>`).join("")}
      </select>
    </label>
  </article>`).join("") : `<p class="muted">لا توجد طلبات بعد.</p>`}`;
  body.querySelectorAll("[data-order-status]").forEach((sel) => sel.addEventListener("change", async () => {
    await api.updateOrderStatus({ code: sel.dataset.orderStatus, status: sel.value });
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  }));
}

// Products tab: price + per-branch stock editing, add/delete.
function renderProductsTab(body, data) {
  body.innerHTML = `
  <h2>المنتجات والمخزون (${data.products.length})</h2>
  <p class="muted small">عدّلي السعر أو المخزون لكل فرع، أو أضيفي منتجاً جديداً من النموذج تحت الجدول.</p>
  <div class="table-wrap"><table class="admin-table">
    <thead><tr><th>المنتج</th><th>الفئة</th><th>السعر (ج)</th><th>مخزون البلد</th><th>مخزون المصيف</th><th></th></tr></thead>
    <tbody>
    ${data.products.map((p) => `
      <tr>
        <td>${escapeHtml(p.nameAr)}</td><td>${escapeHtml(p.category)}</td>
        <td><input type="number" min="0" value="${p.price}" data-price="${p.id}" aria-label="price"></td>
        <td><input type="number" min="0" value="${p.stockBalad}" data-stock-balad="${p.id}" aria-label="stock balad"></td>
        <td><input type="number" min="0" value="${p.stockMasif}" data-stock-masif="${p.id}" aria-label="stock masif"></td>
        <td><button class="btn btn-danger btn-small" data-delete-product="${p.id}">حذف</button></td>
      </tr>`).join("")}
    </tbody>
  </table></div>
  <button class="btn btn-primary" id="save-products">حفظ التعديلات</button>
  <form id="add-product-form" class="card-form">
    <h3>إضافة منتج جديد</h3>
    <input name="nameAr" placeholder="اسم المنتج بالعربي" required>
    <input name="price" type="number" min="0" placeholder="السعر بالجنيه" required>
    <select name="category"><option value="makeup">ميكب</option><option value="accessories">إكسسوارات</option><option value="gifts">هدايا</option></select>
    <input name="image" placeholder="مسار الصورة (مثال: assets/images/p-new.jpg)">
    <button class="btn btn-primary" type="submit">إضافة المنتج</button>
  </form>`;
  body.querySelector("#save-products").addEventListener("click", async () => {
    for (const p of data.products) {
      const price = body.querySelector(`[data-price="${p.id}"]`).value;
      const balad = body.querySelector(`[data-stock-balad="${p.id}"]`).value;
      const masif = body.querySelector(`[data-stock-masif="${p.id}"]`).value;
      await api.saveProduct({ ...p, price: Number(price), stockBalad: Number(balad), stockMasif: Number(masif) });
    }
    alert("تم الحفظ (ديمو).");
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  });
  body.querySelectorAll("[data-delete-product]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("حذف المنتج؟")) return;
    await api.deleteProduct(Number(b.dataset.deleteProduct));
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  }));
  body.querySelector("#add-product-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    await api.saveProduct({ nameAr: d.nameAr, nameEn: d.nameAr, descAr: "", descEn: "", price: Number(d.price), oldPrice: null, category: d.category, audience: "her", badge: "new", image: d.image || "assets/images/p-bouquet.jpg", variants: [], weight: 0.2, stockBalad: 0, stockMasif: 0, occasions: [] });
    alert("تمت إضافة المنتج (ديمو).");
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  });
}

// Customers tab: derived from demo orders.
function renderCustomersTab(body, data) {
  body.innerHTML = `<h2>العملاء (${data.customers.length})</h2>
  ${data.customers.length ? `<div class="table-wrap"><table class="admin-table">
    <thead><tr><th>الاسم</th><th>الموبايل</th><th>عدد الطلبات</th><th>إجمالي المشتريات</th><th>نقاط الولاء</th></tr></thead>
    <tbody>${data.customers.map((c) => `<tr><td>${escapeHtml(c.name)}</td><td dir="ltr">${escapeHtml(c.phone)}</td><td>${c.orders}</td><td>${formatPrice(c.total)}</td><td>${c.points}</td></tr>`).join("")}</tbody>
  </table></div>` : `<p class="muted">لا يوجد عملاء بعد — العملاء بيتسجلوا تلقائياً من الطلبات.</p>`}`;
}

// Coupons tab: list + add.
function renderCouponsTab(body, data) {
  body.innerHTML = `<h2>أكواد الخصم</h2>
  ${data.promos.map((p) => `<div class="card promo-card"><code dir="ltr">${escapeHtml(p.code)}</code><p>${escapeHtml(p.descAr || "")} — ${p.type === "percent" ? p.value + "٪" : p.value + " ج"}${p.minTotal ? ` — حد أدنى ${p.minTotal} ج` : ""}</p><button class="btn btn-danger btn-small" data-delete-promo="${escapeHtml(p.code)}">حذف</button></div>`).join("")}
  <form id="add-promo-form" class="card-form">
    <h3>إضافة كود خصم</h3>
    <input name="code" placeholder="الكود (مثال: SAVE15)" required dir="ltr">
    <input name="value" type="number" min="1" placeholder="قيمة الخصم ٪" required>
    <input name="minTotal" type="number" min="0" placeholder="حد أدنى للطلب (اختياري)">
    <input name="descAr" placeholder="وصف الكود بالعربي">
    <button class="btn btn-primary" type="submit">إضافة الكود</button>
  </form>`;
  body.querySelectorAll("[data-delete-promo]").forEach((b) => b.addEventListener("click", async () => {
    await api.deletePromo(b.dataset.deletePromo);
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  }));
  body.querySelector("#add-promo-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    await api.savePromo({ code: d.code.trim().toUpperCase(), type: "percent", value: Number(d.value), minTotal: Number(d.minTotal) || 0, firstOrderOnly: false, usageCap: 100, used: 0, active: true, descAr: d.descAr || "", descEn: "" });
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  });
}

// Reviews tab: approve / delete.
function renderReviewsTab(body, data) {
  body.innerHTML = `<h2>آراء العملاء (${data.reviews.length})</h2>
  ${data.reviews.length ? data.reviews.map((r) => `
  <div class="card"><strong>${escapeHtml(r.name)}</strong> — ${"★".repeat(r.rating)} — ${r.approved ? "معتمد" : "بانتظار الاعتماد"}<p>${escapeHtml(r.text)}</p>
  <div class="btn-row">
    <button class="btn btn-outline btn-small" data-review-approve="${r.id}">اعتماد</button>
    <button class="btn btn-danger btn-small" data-review-delete="${r.id}">حذف</button>
  </div></div>`).join("") : `<p class="muted">لا توجد آراء بعد.</p>`}`;
  body.querySelectorAll("[data-review-approve]").forEach((b) => b.addEventListener("click", async () => { await api.moderateReview({ id: Number(b.dataset.reviewApprove), action: "approve" }); window.dispatchEvent(new CustomEvent("antika:rerender")); }));
  body.querySelectorAll("[data-review-delete]").forEach((b) => b.addEventListener("click", async () => { await api.moderateReview({ id: Number(b.dataset.reviewDelete), action: "delete" }); window.dispatchEvent(new CustomEvent("antika:rerender")); }));
}

// Returns tab.
function renderReturnsTab(body, data) {
  body.innerHTML = `<h2>طلبات الاستبدال والاسترجاع (${data.returns.length})</h2>
  ${data.returns.length ? data.returns.map((r) => `
  <div class="card"><strong>${escapeHtml(r.code)}</strong> — ${escapeHtml(r.status)}<p>${escapeHtml(r.reason)}</p>
  <select data-return-status="${r.id}">
    ${["pending", "approved", "rejected", "completed"].map((s) => `<option ${r.status === s ? "selected" : ""}>${s}</option>`).join("")}
  </select></div>`).join("") : `<p class="muted">لا توجد طلبات استرجاع بعد.</p>`}`;
  body.querySelectorAll("[data-return-status]").forEach((sel) => sel.addEventListener("change", async () => {
    await api.updateReturnStatus({ id: Number(sel.dataset.returnStatus), status: sel.value });
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  }));
}

// Abandoned carts tab.
function renderCartsTab(body, data) {
  body.innerHTML = `<h2>السلات المتروكة (${data.carts.length})</h2>
  ${data.carts.length ? data.carts.map((c) => `<div class="card"><span dir="ltr">${escapeHtml(c.phone)}</span> — ${c.items.length} منتج — ${new Date(c.createdAt).toLocaleString("ar-EG")}</div>`).join("") : `<p class="muted">لا توجد سلات متروكة مسجلة بعد. (السلة بتتسجل لما العميل يكتب موبايله في إتمام الطلب ويسيب الصفحة.)</p>`}`;
}

// Financial reports tab.
async function renderReportsTab(body) {
  const rep = await api.adminReports();
  body.innerHTML = `
  <h2>التقارير المالية (ديمو)</h2>
  <div class="stat-grid">
    <div class="card stat"><strong>${formatPrice(rep.revenue)}</strong><span>إيراد الطلبات</span></div>
    <div class="card stat"><strong>${rep.ordersCount}</strong><span>طلب مدفوع/قيد التنفيذ</span></div>
    <div class="card stat"><strong>${formatPrice(rep.shippingFees)}</strong><span>رسوم شحن محصلة</span></div>
  </div>
  <h3>أفضل المنتجات مبيعاً</h3>
  ${rep.bestProducts.length ? rep.bestProducts.map((p) => `<div class="card order-row"><strong>${escapeHtml(p.name)}</strong> — ${p.qty} قطعة — ${formatPrice(p.revenue)}</div>`).join("") : `<p class="muted">لا توجد مبيعات ديمو بعد.</p>`}
  <h3>أفضل العملاء</h3>
  ${rep.bestCustomers.length ? rep.bestCustomers.map((c) => `<div class="card order-row"><strong>${escapeHtml(c.name)}</strong> — ${formatPrice(c.total)}</div>`).join("") : `<p class="muted">لا يوجد عملاء بعد.</p>`}
  <p class="muted small">${escapeHtml(rep.note || "")}</p>`;
}

// CMS tab: store open/close, announcement, hero texts, delivery zones.
function renderCmsTab(body, data) {
  const s = data.settings;
  body.innerHTML = `
  <h2>إدارة المحتوى والإعدادات</h2>
  <form id="cms-form" class="card-form">
    <label class="checkbox-line"><input type="checkbox" name="storeOpen" ${s.storeOpen ? "checked" : ""}> المتجر مفتوح للطلبات</label>
    <label class="field"><span>عنوان الهيرو</span><input name="heroTitleAr" value="${escapeHtml(s.heroTitleAr)}"></label>
    <label class="field"><span>وصف الهيرو</span><textarea name="heroSubAr">${escapeHtml(s.heroSubAr)}</textarea></label>
    <label class="field"><span>شريط الإعلان</span><input name="announcementAr" value="${escapeHtml(s.announcementAr)}"></label>
    <label class="field"><span>الشحن المجاني فوق (ج)</span><input name="freeShippingAbove" type="number" value="${s.freeShippingAbove}"></label>
    <label class="field"><span>رسوم تغليف الهدايا (ج)</span><input name="giftWrapFee" type="number" value="${s.giftWrapFee}"></label>
    <button class="btn btn-primary" type="submit">حفظ الإعدادات (ديمو)</button>
  </form>
  <h3>مناطق ورسوم التوصيل</h3>
  ${s.zones.map((z) => `<div class="card order-row"><strong>${escapeHtml(z.nameAr)}</strong> — ${z.fee} ج${z.perKg ? ` + ${z.perKg} ج/كجم` : ""} — ${z.active ? "مفعّلة" : "متوقفة"}</div>`).join("")}
  <form id="add-zone-form" class="card-form">
    <h3>إضافة منطقة توصيل</h3>
    <input name="nameAr" placeholder="اسم المنطقة" required>
    <input name="fee" type="number" min="0" placeholder="الرسوم الأساسية" required>
    <input name="perKg" type="number" min="0" placeholder="رسوم لكل كجم">
    <button class="btn btn-primary" type="submit">إضافة المنطقة</button>
  </form>
  <button class="btn btn-danger" id="reset-demo">إعادة تعيين بيانات الديمو في هذا المتصفح</button>`;
  body.querySelector("#cms-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    await api.saveSettings({ storeOpen: !!d.storeOpen, heroTitleAr: d.heroTitleAr, heroSubAr: d.heroSubAr, announcementAr: d.announcementAr, freeShippingAbove: Number(d.freeShippingAbove), giftWrapFee: Number(d.giftWrapFee) });
    alert("تم حفظ الإعدادات (ديمو).");
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  });
  body.querySelector("#add-zone-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    await api.saveZone({ nameAr: d.nameAr, nameEn: d.nameAr, governorate: "الدقهلية", fee: Number(d.fee), perKg: Number(d.perKg) || 0, active: true });
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  });
  body.querySelector("#reset-demo").addEventListener("click", async () => {
    if (!confirm("هتمسح كل بيانات الديمو في المتصفح ده (طلبات/تعديلات) وترجع للكتالوج الأصلي؟")) return;
    await api.resetDemo();
    location.hash = "#/";
    location.reload();
  });
}

// Staff tab: roles are demo-only here; real roles live in the backend.
function renderStaffTab(body, data) {
  body.innerHTML = `
  <h2>الصلاحيات والموظفين</h2>
  <p class="muted small">في وضع الديمو الأدوار معروضة للعرض فقط — إدارة الحسابات والـPIN الحقيقية من شغل الـBackend.</p>
  ${data.staff.map((m) => `<div class="card order-row"><strong>${escapeHtml(m.name)}</strong> — ${escapeHtml(m.role)}</div>`).join("")}
  <div class="card"><strong>مديرة المتجر</strong> — manager — كل الصلاحيات<br><strong>مسؤولة الطلبات</strong> — orders — الطلبات والاسترجاع فقط<br><strong>محاسبة</strong> — accountant — التقارير المالية فقط</div>`;
}
