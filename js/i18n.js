// Small UI dictionary for the header/hero/chrome. Product and page texts
// come from data/*.json (nameAr/nameEn, ...Ar/...En) so the catalog stays
// editable without touching code. Admin stays Arabic, like the original.
export const STRINGS = {
  ar: {
    home: "الرئيسية", shop: "المتجر", blog: "المدونة", about: "من نحن", track: "تتبع الطلب",
    myOrders: "طلباتي", wishlist: "المفضلة", cart: "السلة", admin: "الإدارة",
    searchPlaceholder: "ابحثي عن منتج…", shopNow: "تسوّقي الآن", addToCart: "أضيفي للسلة",
    outOfStock: "نفدت الكمية", bestsellers: "الأكثر مبيعاً", newest: "وصل حديثاً",
    offers: "العروض", giftBox: "جهّزي بوكس هديتك", categories: "تسوّقي حسب الفئة",
    forHer: "لها", forHim: "له", forKids: "للأطفال", occasions: "حسب المناسبة",
    demoBadge: "نسخة تجريبية — بيانات ديمو", cashOnDelivery: "الدفع عند الاستلام",
    freeShipping: "شحن مجاني فوق ٥٠٠ ج داخل جمصة", whatsappOrder: "اطلبي واتساب",
  },
  en: {
    home: "Home", shop: "Shop", blog: "Blog", about: "About", track: "Track Order",
    myOrders: "My Orders", wishlist: "Wishlist", cart: "Cart", admin: "Admin",
    searchPlaceholder: "Search products…", shopNow: "Shop now", addToCart: "Add to cart",
    outOfStock: "Out of stock", bestsellers: "Best sellers", newest: "New arrivals",
    offers: "Offers", giftBox: "Build your gift box", categories: "Shop by category",
    forHer: "For her", forHim: "For him", forKids: "For kids", occasions: "By occasion",
    demoBadge: "Demo build — demo data", cashOnDelivery: "Cash on delivery",
    freeShipping: "Free shipping over EGP 500 in Gamasa", whatsappOrder: "Order on WhatsApp",
  },
};

let lang = "ar";

// Return the current language ("ar" or "en").
export function getLang() { return lang; }

// Switch language and re-render (caller re-renders the current view).
export function setLang(next) { lang = next === "en" ? "en" : "ar"; return lang; }

// Translate a chrome key.
export function t(key) { return (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.ar[key] || key; }

// Pick the Arabic or English field of a data object.
export function pick(obj, field) {
  if (!obj) return "";
  return lang === "en" ? (obj[field + "En"] || obj[field + "Ar"] || "") : (obj[field + "Ar"] || obj[field + "En"] || "");
}

// Format a price in EGP.
export function formatPrice(amount) {
  const n = Number(amount || 0);
  return lang === "en" ? `EGP ${n.toLocaleString("en-US")}` : `${n.toLocaleString("ar-EG")} ج.م`;
}

// Escape text before inserting it into HTML (prevents breaking the layout).
export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
