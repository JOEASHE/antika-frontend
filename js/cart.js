// Shopping cart screen. Cart items live in js/api.js (getCart/setCart);
// this file only renders them and calls api.quote() for totals.
import { api } from "./api.js";
import { formatPrice, escapeHtml } from "./i18n.js";

// Add a product to the cart (used by every "add to cart" button).
export async function addToCart(productId, qty = 1, variant = null) {
  const cart = await api.getCart();
  const found = cart.find((i) => i.productId === Number(productId) && i.variant === variant);
  if (found) found.qty += qty;
  else cart.push({ productId: Number(productId), qty, variant });
  await api.setCart(cart);
  window.dispatchEvent(new CustomEvent("antika:cart-changed"));
}

// Change a cart line quantity (delta +1 / -1); removes the line at 0.
export async function changeQty(productId, variant, delta) {
  const cart = await api.getCart();
  const line = cart.find((i) => i.productId === Number(productId) && i.variant === variant);
  if (!line) return;
  line.qty += delta;
  await api.setCart(cart.filter((i) => i.qty > 0));
  window.dispatchEvent(new CustomEvent("antika:cart-changed"));
}

// Render the cart page with a live quote (bundle, promo, gift wrap).
export async function renderCart(container, lang) {
  const cart = await api.getCart();
  const promoCode = container.dataset.promo || "";
  if (cart.length === 0) {
    container.innerHTML = `<section class="page-head"><h1>السلة</h1><p class="muted">سلتك فاضية — <a href="#/shop">تسوّقي من المتجر</a></p></section>`;
    return;
  }
  const storefront = await api.getStorefront();
  const quote = await api.quote({ items: cart, promoCode: promoCode || undefined });
  const rows = quote.items.map((line) => `
    <div class="cart-row">
      <img src="${escapeHtml(line.product.image)}" alt="${escapeHtml(line.product.nameAr)}">
      <div>
        <strong><a href="#/product/${line.product.id}">${escapeHtml(line.product.nameAr)}</a></strong>
        ${line.variant ? `<div class="muted small">${escapeHtml(line.variant)}</div>` : ""}
        <div class="muted small">${formatPrice(line.product.price)} × ${line.qty}</div>
      </div>
      <div class="qty-controls">
        <button data-qty="-1" data-id="${line.product.id}" data-variant="${escapeHtml(line.variant || "")}" aria-label="decrease">−</button>
        <span>${line.qty}</span>
        <button data-qty="1" data-id="${line.product.id}" data-variant="${escapeHtml(line.variant || "")}" aria-label="increase">+</button>
      </div>
      <strong>${formatPrice(line.lineTotal)}</strong>
    </div>`).join("");
  container.innerHTML = `
  <section class="page-head"><h1>السلة</h1></section>
  <div class="cart-layout">
    <div>${rows}
      ${quote.freeGift ? `<p class="gift-note">هديتك المجانية: ${escapeHtml(quote.freeGift.nameAr)} (ماسكارا) — تضاف تلقائياً عند تأكيد الطلب.</p>` : ""}
      <form id="promo-form" class="promo-form">
        <input name="promo" placeholder="كود خصم (جرّبي WELCOME10)" value="${escapeHtml(promoCode)}">
        <button class="btn btn-outline" type="submit">تطبيق</button>
      </form>
      <label class="checkbox-line"><input type="checkbox" id="gift-wrap"> تغليف هدايا (+${storefront.settings.giftWrapFee} ج)</label>
    </div>
    <aside class="summary card">
      <h2>ملخص الطلب</h2>
      <dl>
        <div><dt>المجموع الفرعي</dt><dd>${formatPrice(quote.subtotal)}</dd></div>
        ${quote.bundleDiscount ? `<div><dt>عرض اشتري ٢ والتالتة هدية</dt><dd>− ${formatPrice(quote.bundleDiscount)}</dd></div>` : ""}
        ${quote.promoDiscount ? `<div><dt>خصم الكود</dt><dd>− ${formatPrice(quote.promoDiscount)}</dd></div>` : ""}
        <div><dt>تغليف الهدايا</dt><dd id="wrap-fee">${formatPrice(0)}</dd></div>
        <div class="total"><dt>الإجمالي</dt><dd id="cart-total">${formatPrice(quote.total)}</dd></div>
      </dl>
      <p class="muted small">الشحن بيتحسب في خطوة إتمام الطلب حسب المنطقة أو الاستلام من الفرع (مجاني).</p>
      <a class="btn btn-primary btn-block" href="#/checkout">إتمام الطلب</a>
      <a class="btn btn-outline btn-block" href="#/giftbox">جهّزي بوكس هديتك</a>
    </aside>
  </div>`;
  container.querySelectorAll("[data-qty]").forEach((b) => b.addEventListener("click", async () => {
    await changeQty(b.dataset.id, b.dataset.variant || null, Number(b.dataset.qty));
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  }));
  container.querySelector("#promo-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = new FormData(e.target).get("promo").trim().toUpperCase();
    try {
      await api.quote({ items: cart, promoCode: code || undefined });
      container.dataset.promo = code;
      window.dispatchEvent(new CustomEvent("antika:rerender"));
    } catch (err) { alert(err.message); }
  });
  container.querySelector("#gift-wrap").addEventListener("change", (e) => {
    const fee = e.target.checked ? storefront.settings.giftWrapFee : 0;
    container.querySelector("#wrap-fee").textContent = formatPrice(fee);
    container.querySelector("#cart-total").textContent = formatPrice(quote.total + fee);
  });
}
