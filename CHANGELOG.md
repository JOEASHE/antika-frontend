# CHANGELOG — Antika Store (Frontend)

## v1.0.0 — 2026-12-10
- First static frontend release: HTML + CSS + vanilla JS, runs on VS Code Live Server with no npm, no build, no server, no database.
- Customer screens: home, shop (search/filter/sort), product page, cart, checkout (delivery by zone / free branch pickup), tracking with random tracking token, my orders, wishlist, gift box, offers/coupons, About/Terms/Shipping/Returns/Privacy/FAQ, branches + map, blog.
- Admin screens (Arabic, Demo simulation): dashboard, orders, products/stock per branch, customers, coupons, reviews, returns, abandoned carts, financial reports, CMS/settings, staff roles, JSON export.
- Single data layer `js/api.js` with two modes: Demo (local `data/*.json` + localStorage) and API (`API_BASE_URL` in `js/config.js`).
- Demo data: the 12 demo products, 5 delivery zones, 2 demo promo codes, 6 FAQs, 2 banners, 2 blog posts from the original build. All clearly labelled demo.
- No real login, no real payment, no backend — the user builds the backend (see README § API endpoints).
