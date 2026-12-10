// "Build your gift box": pick products into a box, add a card message,
// then move the whole box into the cart as one gift-wrapped order.
import { api } from "./api.js";
import { formatPrice, escapeHtml } from "./i18n.js";

// Render the gift-box builder.
export async function renderGiftBox(container) {
  const products = await api.listProducts({});
  const box = await api.getGiftBox();
  const boxTotal = box.reduce((sum, item) => {
    const p = products.find((x) => x.id === item.productId);
    return sum + (p ? p.price * item.qty : 0);
  }, 0);
  container.innerHTML = `
  <section class="page-head">
    <h1>جهّزي بوكس هديتك</h1>
    <p class="muted">اختاري المنتجات، واكتبي رسالة الكارت، والبوكس هيوصل متغلف وجاهز للإهداء.</p>
  </section>
  <div class="giftbox-layout">
    <div class="product-grid small">
      ${products.map((p) => `
      <article class="product-card">
        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.nameAr)}" loading="lazy">
        <div class="product-body">
          <h3>${escapeHtml(p.nameAr)}</h3>
          <p class="product-price">${formatPrice(p.price)}</p>
          <button class="btn btn-outline btn-block" data-box-add="${p.id}">أضيفي للبوكس</button>
        </div>
      </article>`).join("")}
    </div>
    <aside class="summary card">
      <h2>بوكس هديتك</h2>
      ${box.length ? `<ul>${box.map((item) => {
        const p = products.find((x) => x.id === item.productId);
        return p ? `<li>${escapeHtml(p.nameAr)} × ${item.qty} — ${formatPrice(p.price * item.qty)}</li>` : "";
      }).join("")}</ul>` : `<p class="muted">البوكس فاضي — اختاري منتجات من الشمال.</p>`}
      <p><strong>إجمالي البوكس: ${formatPrice(boxTotal)}</strong></p>
      <label class="field"><span>رسالة كارت الإهداء</span><textarea id="giftbox-message" placeholder="اكتبي رسالتك…"></textarea></label>
      <button class="btn btn-primary btn-block" id="giftbox-to-cart" ${box.length ? "" : "disabled"}>أضيفي البوكس للسلة</button>
      <button class="btn btn-outline btn-block" id="giftbox-clear">فضّي البوكس</button>
    </aside>
  </div>`;
  container.querySelectorAll("[data-box-add]").forEach((b) => b.addEventListener("click", async () => {
    const current = await api.getGiftBox();
    const found = current.find((i) => i.productId === Number(b.dataset.boxAdd));
    if (found) found.qty += 1; else current.push({ productId: Number(b.dataset.boxAdd), qty: 1 });
    await api.setGiftBox(current);
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  }));
  container.querySelector("#giftbox-clear").addEventListener("click", async () => {
    await api.setGiftBox([]);
    window.dispatchEvent(new CustomEvent("antika:rerender"));
  });
  container.querySelector("#giftbox-to-cart").addEventListener("click", async () => {
    const current = await api.getGiftBox();
    const cart = await api.getCart();
    current.forEach((item) => {
      const found = cart.find((i) => i.productId === item.productId && i.variant === null);
      if (found) found.qty += item.qty; else cart.push({ productId: item.productId, qty: item.qty, variant: null });
    });
    await api.setCart(cart);
    await api.setGiftBox([]);
    window.dispatchEvent(new CustomEvent("antika:cart-changed"));
    location.hash = "#/cart";
  });
}
