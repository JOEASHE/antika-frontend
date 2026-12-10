// Checkout: delivery by zone or free branch pickup, then place the order.
// Pricing always comes from api.quote(); the order goes through api.placeOrder().
import { api, normalizePhone } from "./api.js";
import { formatPrice, escapeHtml } from "./i18n.js";

let lastQuote = null;

// Render the checkout form + live summary. On submit, place the order and
// show the confirmation screen with the order code + tracking token.
export async function renderCheckout(container) {
  const cart = await api.getCart();
  if (cart.length === 0) {
    container.innerHTML = `<section class="page-head"><h1>إتمام الطلب</h1><p class="muted">سلتك فاضية — <a href="#/shop">تسوّقي من المتجر</a></p></section>`;
    return;
  }
  const storefront = await api.getStorefront();
  const settings = storefront.settings;
  const quote = await api.quote({ items: cart });
  lastQuote = quote;
  container.innerHTML = `
  <section class="page-head"><h1>إتمام الطلب</h1><p class="muted">الدفع عند الاستلام نقداً فقط</p></section>
  <form id="checkout-form" class="checkout-layout">
    <div class="card-form">
      <label class="field"><span>الاسم بالكامل *</span><input name="customerName" required placeholder="مثال: سارة أحمد"></label>
      <label class="field"><span>رقم الموبايل *</span><input name="phone" type="tel" required placeholder="01xxxxxxxxx" dir="ltr"></label>
      <fieldset class="field"><legend>طريقة الاستلام *</legend>
        <label class="radio-line"><input type="radio" name="fulfillment" value="delivery" checked> توصيل لباب البيت</label>
        <label class="radio-line"><input type="radio" name="fulfillment" value="pickup"> استلام من الفرع (مجاني)</label>
      </fieldset>
      <div id="delivery-fields">
        <label class="field"><span>منطقة التوصيل *</span>
          <select name="zoneId">${settings.zones.filter((z) => z.active).map((z) => `<option value="${z.id}">${escapeHtml(z.nameAr)} — ${z.fee} ج${z.perKg ? ` + ${z.perKg} ج/كجم` : ""}</option>`).join("")}</select>
        </label>
        <label class="field"><span>العنوان بالتفصيل *</span><textarea name="address" placeholder="المحافظة، المدينة، الشارع، رقم العمارة، الدور"></textarea></label>
      </div>
      <div id="pickup-fields" hidden>
        <label class="field"><span>اختاري الفرع *</span>
          <select name="branch">
            ${settings.branches.map((b) => `<option value="${b.id}">${escapeHtml(b.nameAr)} — ${escapeHtml(b.addressAr)}</option>`).join("")}
          </select>
        </label>
      </div>
      <label class="field"><span>كود خصم</span><input name="promoCode" placeholder="WELCOME10"></label>
      <label class="checkbox-line"><input type="checkbox" name="useLoyalty"> استخدمي نقاط الولاء المتاحة</label>
      <label class="checkbox-line"><input type="checkbox" name="giftWrap"> تغليف هدايا (+${settings.giftWrapFee} ج)</label>
      <label class="field"><span>رسالة كارت الإهداء</span><textarea name="giftMessage" placeholder="اكتبي رسالتك هنا…"></textarea></label>
      <label class="field"><span>ملاحظات</span><textarea name="notes" placeholder="أي ملاحظات إضافية"></textarea></label>
      <p class="error" id="checkout-error" hidden></p>
      <button class="btn btn-primary btn-block" type="submit">تأكيد الطلب</button>
    </div>
    <aside class="summary card">
      <h2>ملخص الطلب</h2>
      <div id="quote-box">${quoteHtml(quote)}</div>
    </aside>
  </form>`;
  const form = container.querySelector("#checkout-form");
  const refreshQuote = async () => {
    const data = Object.fromEntries(new FormData(form));
    try {
      const q = await api.quote({
        items: cart,
        promoCode: data.promoCode?.trim() || undefined,
        useLoyalty: !!data.useLoyalty,
        fulfillment: data.fulfillment,
        zoneId: data.zoneId ? Number(data.zoneId) : undefined,
        giftWrap: !!data.giftWrap,
        phone: data.phone || undefined,
      });
      lastQuote = q;
      container.querySelector("#quote-box").innerHTML = quoteHtml(q);
      container.querySelector("#checkout-error").hidden = true;
    } catch (err) {
      container.querySelector("#checkout-error").textContent = err.message;
      container.querySelector("#checkout-error").hidden = false;
    }
  };
  form.addEventListener("change", async (e) => {
    if (e.target.name === "fulfillment") {
      container.querySelector("#delivery-fields").hidden = e.target.value !== "delivery";
      container.querySelector("#pickup-fields").hidden = e.target.value !== "pickup";
    }
    await refreshQuote();
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const payload = {
      customerName: data.customerName.trim(),
      phone: normalizePhone(data.phone),
      fulfillment: data.fulfillment,
      zoneId: data.fulfillment === "delivery" ? Number(data.zoneId) : undefined,
      address: data.fulfillment === "delivery" ? data.address : "",
      branch: data.fulfillment === "pickup" ? data.branch : undefined,
      promoCode: data.promoCode?.trim() || undefined,
      useLoyalty: !!data.useLoyalty,
      giftWrap: !!data.giftWrap,
      giftMessage: data.giftMessage || "",
      notes: data.notes || "",
      items: cart,
    };
    try {
      const result = await api.placeOrder(payload);
      renderConfirmation(container, result);
    } catch (err) {
      container.querySelector("#checkout-error").textContent = err.message;
      container.querySelector("#checkout-error").hidden = false;
      container.querySelector("#checkout-error").scrollIntoView({ behavior: "smooth" });
    }
  });
}

// Quote breakdown HTML (reused on every change).
function quoteHtml(q) {
  return `
  <dl>
    <div><dt>المجموع الفرعي</dt><dd>${formatPrice(q.subtotal)}</dd></div>
    ${q.bundleDiscount ? `<div><dt>عرض اشتري ٢ والتالتة هدية</dt><dd>− ${formatPrice(q.bundleDiscount)}</dd></div>` : ""}
    ${q.promoDiscount ? `<div><dt>خصم الكود (${escapeHtml(q.promo)})</dt><dd>− ${formatPrice(q.promoDiscount)}</dd></div>` : ""}
    ${q.loyaltyUsed ? `<div><dt>نقاط ولاء مستخدمة</dt><dd>− ${formatPrice(q.loyaltyUsed)}</dd></div>` : ""}
    <div><dt>الشحن</dt><dd>${q.shippingFee === 0 ? "مجاني" : formatPrice(q.shippingFee)}</dd></div>
    ${q.giftWrapFee ? `<div><dt>تغليف الهدايا</dt><dd>${formatPrice(q.giftWrapFee)}</dd></div>` : ""}
    <div class="total"><dt>الإجمالي (كاش عند الاستلام)</dt><dd>${formatPrice(q.total)}</dd></div>
  </dl>
  ${q.freeGift ? `<p class="gift-note">هديتك المجانية: ${escapeHtml(q.freeGift.nameAr)}</p>` : ""}
  ${q.loyaltyEarned ? `<p class="muted small">هتكسبي ${q.loyaltyEarned} نقطة ولاء من الطلب ده.</p>` : ""}`;
}

// Confirmation screen: shows the order code AND the secret tracking token
// once — the customer must save the token to track the order later.
function renderConfirmation(container, result) {
  const order = result.order;
  container.innerHTML = `
  <section class="confirmation card">
    <h1>تم استلام طلبك بنجاح</h1>
    <p>هنأكد الطلب معاكي تليفونياً أو واتساب قبل التجهيز.</p>
    <dl class="confirmation-details">
      <div><dt>رقم الطلب</dt><dd><strong>${escapeHtml(order.code)}</strong></dd></div>
      <div><dt>الإجمالي (كاش)</dt><dd><strong>${formatPrice(order.total)}</strong></dd></div>
      <div><dt>الاستلام</dt><dd>${order.fulfillment === "pickup" ? "استلام من الفرع" : "توصيل لباب البيت"}</dd></div>
    </dl>
    <div class="token-box">
      <p><strong>رمز التتبع السري — احتفظي بيه:</strong></p>
      <code id="tracking-token" dir="ltr">${escapeHtml(order.trackingToken)}</code>
      <button class="btn btn-outline" id="copy-token" type="button">نسخ الرمز</button>
      <p class="muted small">من غير الرمز ده + رقم موبايلك مش هتقدري تتابعي الطلب أو تلغيه. الرقم المتسلسل لوحده مش كفاية.</p>
    </div>
    <div class="btn-row">
      <a class="btn btn-primary" href="#/track?code=${escapeHtml(order.code)}">تتبعي طلبك</a>
      <a class="btn btn-outline" href="#/shop">كمّلي تسوق</a>
    </div>
  </section>`;
  container.querySelector("#copy-token").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(order.trackingToken); alert("تم نسخ الرمز."); }
    catch { alert("انسخي الرمز يدوياً من الشاشة."); }
  });
}
