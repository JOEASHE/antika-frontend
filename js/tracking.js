// Order tracking + My Orders + cancel/edit/return.
// Tracking needs the order code AND the secret tracking token AND the phone:
// the sequential code alone is never enough (see README).
import { api, normalizePhone } from "./api.js";
import { formatPrice, escapeHtml } from "./i18n.js";

const STATUS_NAMES = {
  new: "جديد", confirmed: "تم التأكيد", preparing: "قيد التجهيز",
  out: "خرج للتوصيل", ready: "جاهز للاستلام", delivered: "تم التوصيل",
  completed: "مكتمل", cancelled: "ملغي",
};
export function statusName(status) { return STATUS_NAMES[status] || status; }

// Render one tracked order with cancel / edit / return actions.
function orderCard(order, { onAction } = {}) {
  const canChange = ["new", "confirmed"].includes(order.status);
  return `
  <article class="card order-card">
    <header><strong>${escapeHtml(order.code)}</strong> — <span class="status">${escapeHtml(statusName(order.status))}</span></header>
    <p class="muted small">${new Date(order.createdAt).toLocaleString("ar-EG")} — ${order.fulfillment === "pickup" ? "استلام من الفرع" : "توصيل"}</p>
    <ul class="order-items">
      ${order.items.map((i) => `<li>${escapeHtml(i.nameAr)} × ${i.qty} — ${formatPrice(i.price * i.qty)}</li>`).join("")}
    </ul>
    <p><strong>الإجمالي: ${formatPrice(order.total)}</strong></p>
    ${order.address ? `<p class="muted small">العنوان: ${escapeHtml(order.address)}</p>` : ""}
    ${order.giftMessage ? `<p class="muted small">رسالة الإهداء: ${escapeHtml(order.giftMessage)}</p>` : ""}
    ${canChange ? `
    <div class="btn-row">
      <button class="btn btn-outline" data-action="edit" data-code="${escapeHtml(order.code)}">تعديل العنوان / الفرع / الملاحظات</button>
      <button class="btn btn-danger" data-action="cancel" data-code="${escapeHtml(order.code)}">إلغاء الطلب</button>
    </div>` : ""}
    ${["delivered", "completed"].includes(order.status) ? `
    <div class="btn-row">
      <button class="btn btn-outline" data-action="return" data-code="${escapeHtml(order.code)}">طلب استبدال / استرجاع</button>
    </div>` : ""}
  </article>`;
}

// Track-order page (code + token + phone).
export function renderTrack(container, params = {}) {
  container.innerHTML = `
  <section class="page-head"><h1>تتبع الطلب</h1><p class="muted">هتحتاجي رقم الطلب + رمز التتبع السري اللي ظهر في شاشة التأكيد + رقم موبايلك.</p></section>
  <form id="track-form" class="card-form">
    <label class="field"><span>رقم الطلب</span><input name="code" placeholder="ANT-1001" value="${escapeHtml(params.code || "")}" required dir="ltr"></label>
    <label class="field"><span>رمز التتبع السري</span><input name="token" placeholder="الرمز المكوّن من ٣٢ حرفاً" required dir="ltr"></label>
    <label class="field"><span>رقم الموبايل</span><input name="phone" type="tel" placeholder="01xxxxxxxxx" required dir="ltr"></label>
    <p class="error" id="track-error" hidden></p>
    <button class="btn btn-primary" type="submit">بحث</button>
  </form>
  <div id="track-result"></div>`;
  container.querySelector("#track-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const resultBox = container.querySelector("#track-result");
    const errorBox = container.querySelector("#track-error");
    try {
      const { order } = await api.trackOrder({ code: data.code.trim(), trackingToken: data.token.trim(), phone: normalizePhone(data.phone) });
      errorBox.hidden = true;
      resultBox.innerHTML = orderCard(order);
      wireOrderActions(resultBox, order);
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.hidden = false;
      resultBox.innerHTML = "";
    }
  });
}

// Handle one cancel / edit / return action for one order.
async function handleOrderAction(order, action) {
  const token = prompt("اكتبي رمز التتبع السري للتأكيد:");
  if (!token) return;
  const phone = prompt("اكتبي رقم موبايلك:");
  if (!phone) return;
  try {
    if (action === "cancel") {
      await api.cancelOrder({ code: order.code, trackingToken: token.trim(), phone: normalizePhone(phone) });
      alert("تم إلغاء الطلب.");
    } else if (action === "edit") {
      const address = prompt("العنوان الجديد (سيبيه فاضي لو مش هيتغير):", order.address || "");
      const notes = prompt("ملاحظات جديدة:", order.notes || "");
      await api.updateOrder({ code: order.code, trackingToken: token.trim(), phone: normalizePhone(phone), patch: { address, notes } });
      alert("تم تعديل الطلب.");
    } else if (action === "return") {
      const reason = prompt("سبب الاستبدال / الاسترجاع:");
      if (!reason) return;
      await api.requestReturn({ code: order.code, trackingToken: token.trim(), phone: normalizePhone(phone), reason });
      alert("تم إرسال طلب الاسترجاع، وهنراجعه في الأدمن.");
    }
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  } catch (err) { alert(err.message); }
}

// Wire cancel / edit / return buttons inside a box; each button is wired
// once, to its own order (looked up by order code).
function wireOrderActions(box, orders) {
  const list = Array.isArray(orders) ? orders : [orders];
  box.querySelectorAll("[data-action]").forEach((btn) => {
    const order = list.find((o) => o.code === btn.dataset.code);
    if (!order) return;
    btn.addEventListener("click", () => handleOrderAction(order, btn.dataset.action));
  });
}

// My Orders page: phone + one tracking token (the token proves ownership).
export function renderMyOrders(container) {
  container.innerHTML = `
  <section class="page-head"><h1>طلباتي</h1><p class="muted">اكتبي رقم موبايلك + رمز تتبع لأي طلب من طلباتك لعرض كل طلباتك ونقاط ولائك.</p></section>
  <form id="myorders-form" class="card-form">
    <label class="field"><span>رقم الموبايل</span><input name="phone" type="tel" placeholder="01xxxxxxxxx" required dir="ltr"></label>
    <label class="field"><span>رمز تتبع لأي طلب من طلباتك</span><input name="token" placeholder="رمز التتبع السري" required dir="ltr"></label>
    <p class="error" id="myorders-error" hidden></p>
    <button class="btn btn-primary" type="submit">عرض طلباتي</button>
  </form>
  <div id="myorders-result"></div>`;
  container.querySelector("#myorders-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const resultBox = container.querySelector("#myorders-result");
    const errorBox = container.querySelector("#myorders-error");
    try {
      const { orders, loyaltyBalance, customerName } = await api.myOrders({ phone: normalizePhone(data.phone), trackingToken: data.token.trim() });
      errorBox.hidden = true;
      resultBox.innerHTML = `
        <p>أهلاً ${escapeHtml(customerName)} — نقاط ولائك: <strong>${loyaltyBalance}</strong> نقطة</p>
        ${orders.length ? orders.map((o) => orderCard(o)).join("") : `<p class="muted">لا توجد طلبات بعد.</p>`}`;
      wireOrderActions(resultBox, orders);
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.hidden = false;
      resultBox.innerHTML = "";
    }
  });
}
