// Wishlist screen. Ids are stored through js/api.js only.
import { api } from "./api.js";
import { productCard } from "./products.js";

// Toggle a product in the wishlist.
export async function toggleWishlist(productId) {
  const list = await api.getWishlist();
  const id = Number(productId);
  const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  await api.setWishlist(next);
  window.dispatchEvent(new CustomEvent("antika:cart-changed"));
  return next;
}

// Render the wishlist page.
export async function renderWishlist(container, lang) {
  const ids = await api.getWishlist();
  if (ids.length === 0) {
    container.innerHTML = `<section class="page-head"><h1>المفضلة</h1><p class="muted">لسه مفيش منتجات في المفضلة — <a href="#/shop">تسوّقي من المتجر</a></p></section>`;
    return;
  }
  const products = (await api.listProducts({})).filter((p) => ids.includes(p.id));
  container.innerHTML = `
  <section class="page-head"><h1>المفضلة</h1></section>
  <div class="product-grid">${products.map((p) => productCard(p, lang)).join("")}</div>`;
}
