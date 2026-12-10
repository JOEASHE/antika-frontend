# أنتيكا ستور — الواجهة الأمامية (Frontend) — v1.0 — 2026-12-10

متجر أنتيكا (ميكب • إكسسوارات • هدايا) في جمصة — نسخة واجهة أمامية **ثابتة** تشتغل على Live Server من غير npm أو Build أو سيرفر أو قاعدة بيانات. دي الواجهة بس؛ الـBackend هيتبني منفصل (شوف قسم الـAPI تحت).

> **بيانات تجريبية (ديمو):** كل المنتجات والأسعار والآراء في `data/` بيانات تجريبية من النسخة الأصلية، ومكتوب عليها "ديمو" في الواجهة. استبدلها بالكتالوج الحقيقي قبل النشر. مفيش بيانات عملاء حقيقية ولا أسرار ولا PIN في المشروع ده.

## التشغيل على Live Server (خطوة بخطوة)

1. فكّ ملف `antika-frontend.zip` في فولدر جديد.
2. افتح الفولدر في VS Code.
3. نزّل إضافة **Live Server** من Marketplace (لو مش موجودة).
4. افتح `index.html` واضغط **Go Live** (تحت على اليمين) — أو كليك يمين على `index.html` ← **Open with Live Server**.
5. المتصفح هيفتح على `http://127.0.0.1:5500/` (أو رقم بورت شبهه).
6. بديل من غير VS Code: من داخل الفولدر شغّل `python3 -m http.server 8000` وافتح `http://localhost:8000/`.

> مهم: لازم سيرفر http ثابت — **متفتحش `index.html` بالدبل كليك** (`file://`)، لأن ملفات الـJavaScript (ES Modules) والـJSON مش هتتحمل من `file://`.

## بنية المشروع

```
antika-frontend/
├── index.html            # الصفحة الرئيسية (الهيكل + الـSEO + تحميل main.js)
├── favicon.ico           # أيقونة الموقع (من اللوجو الحقيقي)
├── robots.txt            # لمحركات البحث — غيّر example.com للدومين الحقيقي
├── sitemap.xml           # خريطة الموقع — غيّر example.com للدومين الحقيقي
├── README.md             # الملف ده
├── CHANGELOG.md          # سجل التغييرات لكل نسخة
├── css/
│   └── style.css         # كل الستايلات — الألوان في :root فوق الملف
├── js/
│   ├── config.js         # مكان واحد: MODE (demo/api) + API_BASE_URL + VERSION
│   ├── api.js            # ملف البيانات الوحيد — كل الشاشات بتكلمه هو بس
│   ├── i18n.js           # عربي/إنجليزي لنصوص الواجهة + تنسيق الأسعار
│   ├── main.js           # الراوتر (hash) + الهيدر/الفوتر + الصفحة الرئيسية
│   ├── products.js       # المتجر (بحث/فلتر/ترتيب) + صفحة المنتج
│   ├── cart.js           # السلة + حساب الخصومات
│   ├── checkout.js       # إتمام الطلب (توصيل/استلام) + شاشة التأكيد
│   ├── tracking.js       # تتبع الطلب + طلباتي + إلغاء/تعديل/استرجاع
│   ├── wishlist.js       # المفضلة
│   ├── giftbox.js        # جهّزي بوكس هديتك
│   ├── pages.js          # من نحن/الشروط/الشحن/الاسترجاع/الخصوصية/الأسئلة/الفروع/العروض/المدونة
│   └── admin.js          # لوحة الأدمن (ديمو)
├── data/
│   ├── products.json     # الـ12 منتج الديمو (الاسم/السعر/الصورة/المخزون لكل فرع)
│   └── settings.json     # الإعدادات: الفروع، المناطق، الأكواد، الأسئلة، البانرات، المقالات
└── assets/
    └── images/           # كل الصور داخل المشروع (اللوجو + صور المنتجات) — مفيش صور خارجية
```

## دليل التعديل السريع

| عايز تغيّر إيه؟ | فين بالظبط؟ |
|---|---|
| **سعر منتج** | `data/products.json` — دور على المنتج وغيّر رقم `price` (مثال: `"price": 185`). |
| **تليفون / واتساب** | `data/settings.json` — `phoneDisplay` و`whatsapp` و`branchBaladPhone` / `branchMasifPhone`، ورابط الواتساب في `index.html` (ابحث عن `wa.me/201006333777`). |
| **لون** | `css/style.css` — فوق الملف في `:root`: غيّر `--maroon` (النبيتي) أو `--gold` (الذهبي) وهيتغير في الموقع كله. |
| **إضافة منتج جديد (أقل من دقيقة)** | 1) حط صورته في `assets/images/`. 2) انسخ أي منتج في `data/products.json` وغيّر `id` (رقم جديد) و`nameAr` و`price` و`image` و`stockBalad` و`stockMasif`. 3) اعمل Refresh. أو من لوحة الأدمن (ديمو) ← المنتجات ← إضافة منتج. |
| **إضافة صفحة جديدة** | 1) اكتب دالة render في `js/pages.js`. 2) ضيف سطر راوتر في `js/main.js` داخل `route()`. 3) ضيف رابطها في الهيدر/الفوتر في `js/main.js`. |
| **تغيير صورة** | بدّل الملف في `assets/images/` بنفس الاسم، أو غيّر قيمة `image` في `data/products.json` / `data/settings.json`. |

## الوضعان: Demo و API

- **Demo** (الافتراضي): `js/config.js` فيه `MODE: "demo"`. البيانات من `data/*.json`، وأي حفظ (طلبات/سلة/مفضلة) بيبقى في `localStorage` في المتصفح بس للديمو. **دخول الأدمن في الديمو محاكاة مش حماية حقيقية** — بيفتح بضغطة واحدة من غير PIN، ومكتوب كده في شاشة الدخول. متستخدمش الديمو لطلبات حقيقية.
- **API**: غيّر في `js/config.js`:
  ```js
  MODE: "api",
  API_BASE_URL: "http://localhost:3000", // رابط الـBackend بتاعك، من غير / في الآخر
  ```
  نفس دوال `js/api.js` هتكلم الـBackend بدل الديمو. **ممنوع على أي شاشة تستخدم `fetch` أو `localStorage` مباشرة** — كل التعامل مع البيانات يمر من `js/api.js` بس (اتأكد بـ `grep -rn "fetch(" js/ --include="*.js"` و`grep -rn "localStorage" js/ --include="*.js"` — لازم النتيجتين يطلعوا من `js/api.js` بس).

## جدول الـEndpoints المقترحة للـBackend (قابلة للتعديل)

> عدّل الـpaths والحقول دي زي ما الـBackend بتاعك يعمل — الواجهة بتتوقع نفس أسماء الحقول دي. الـbase هو `API_BASE_URL` من `js/config.js`. كل الردود JSON. الأخطاء: `{ "code": "ERROR_CODE", "message": "رسالة واضحة" }` مع HTTP status مناسب (400 مدخلات غلط، 401 غير مسموح، 404 مش موجود، 500 خطأ سيرفر).

### المتجر والمنتجات

| Method | Path | المدخلات | الرد (200) | الأخطاء |
|---|---|---|---|---|
| GET | `/api/storefront` | — | `{ settings, products, zones, faqs, banners, posts, promos, reviews }` | 500 |
| GET | `/api/products?category=&audience=&occasion=&query=&sort=` | query params للفلترة | `[{ id, nameAr, nameEn, descAr, descEn, price, oldPrice, category, audience, badge, image, variants, weight, stockBalad, stockMasif, occasions }]` | 400 فلتر غلط |
| GET | `/api/products/:id` | — | `{ product, reviews, similar }` | 404 PRODUCT_NOT_FOUND |

### السلة والتسعير والطلبات

| Method | Path | المدخلات | الرد (200) | الأخطاء |
|---|---|---|---|---|
| GET | `/api/cart` | — | `{ items: [{ productId, qty, variant }] }` | 401 |
| PUT | `/api/cart` | `{ items }` | `{ items }` | 400 |
| POST | `/api/quote` | `{ items, promoCode?, useLoyalty?, fulfillment, zoneId?, giftWrap?, phone? }` | `{ subtotal, bundleDiscount, promoDiscount, loyaltyUsed, loyaltyBalance, loyaltyEarned, shippingFee, giftWrapFee, freeGift, total }` | 400 INVALID_PROMO / INVALID_ZONE / OUT_OF_STOCK |
| POST | `/api/orders` | `{ customerName, phone, fulfillment: "delivery"\|"pickup", zoneId?, address?, branch?, items, promoCode?, useLoyalty?, giftWrap?, giftMessage?, notes? }` | `{ code: "ANT-1001", trackingToken: "<32 hex>", total, loyaltyEarned, order }` — **السيرفر يولّد الـtoken العشوائي ويخصم المخزون** | 400 INVALID_INPUT / EMPTY_CART / OUT_OF_STOCK |
| GET | `/api/orders/track?code=&token=&phone=` | query params | `{ order }` — **السيرفر يتحقق من الكود + الـtoken + التليفون قبل عرض أي تفاصيل** | 404 ORDER_NOT_FOUND (رسالة عامة من غير ما يوضح أنهي حقل غلط) |
| GET | `/api/orders?phone=&token=` | query params | `{ orders, loyaltyBalance, customerName }` — الـtoken لأي طلب من طلبات الرقم ده | 403 TOKEN_REQUIRED |
| PATCH | `/api/orders/:code` | `{ trackingToken, phone, address?, branch?, notes? }` — قبل التجهيز بس | `{ order }` | 404 / 400 ORDER_LOCKED |
| POST | `/api/orders/:code/cancel` | `{ trackingToken, phone }` — قبل التجهيز بس، ويرجّع المخزون | `{ order }` | 404 / 400 ORDER_LOCKED |
| POST | `/api/returns` | `{ code, trackingToken, phone, reason }` | `{ ok: true }` | 404 |
| POST | `/api/reviews` | `{ productId, orderCode?, rating, name, text }` — تظهر بعد اعتماد الأدمن | `{ ok: true }` | 400 |
| POST | `/api/notify` | `{ productId, phone }` — "أعلميني لما يتوفر" | `{ ok: true }` | 400 INVALID_INPUT |
| POST | `/api/carts` | `{ phone, items }` — حفظ السلة المتروكة | `{ ok: true }` | 400 |

### الأدمن (كلها تحتاج `Authorization: Bearer <token>`)

| Method | Path | المدخلات | الرد (200) | الأخطاء |
|---|---|---|---|---|
| POST | `/api/admin/login` | `{ pin }` — **الـPIN يتحقق على السيرفر، ويتخزن مجزأ (hash) مش نص صريح** | `{ token, role: "manager"\|"orders"\|"accountant" }` | 401 — بعد 5 محاولات فاشلة قفل 15 دقيقة |
| GET | `/api/admin/data` | — | `{ settings, products, orders, promos, zones, faqs, banners, posts, reviews, returns, carts, customers, staff, stats }` | 401 |
| GET | `/api/admin/reports` | — | `{ revenue, ordersCount, shippingFees, bestProducts, bestCustomers }` | 401 |
| PATCH | `/api/admin/orders/:code/status` | `{ status }` | `{ order }` | 401 / 404 |
| POST/PUT | `/api/admin/products` | منتج كامل (نفس حقول `/api/products`) | `{ product }` | 401 / 400 |
| DELETE | `/api/admin/products/:id` | — | `{ ok: true }` | 401 / 404 |
| POST | `/api/admin/promos` | `{ code, type: "percent"\|"fixed", value, minTotal?, firstOrderOnly?, usageCap?, active, descAr?, descEn? }` | `{ promo }` | 401 / 400 |
| DELETE | `/api/admin/promos/:code` | — | `{ ok: true }` | 401 / 404 |
| POST | `/api/admin/zones` | `{ nameAr, nameEn, governorate, fee, perKg, active }` | `{ zone }` | 401 / 400 |
| PUT | `/api/admin/settings` | إعدادات المتجر (نفس حقول `data/settings.json`) | `{ settings }` | 401 / 400 |
| POST | `/api/admin/faqs` | `{ qAr, qEn, aAr, aEn }` | `{ faq }` | 401 / 400 |
| PATCH | `/api/admin/reviews/:id` | `{ action: "approve"\|"delete" }` | `{ ok: true }` | 401 / 404 |
| PATCH | `/api/admin/returns/:id` | `{ status }` | `{ ok: true }` | 401 / 404 |
| GET | `/api/admin/export` | — | نسخة JSON كاملة من البيانات (للنسخ الاحتياطي) | 401 |

## المميزات الموجودة والمش موجودة

**موجود في الواجهة:**
- تصفح المنتجات، بحث، فلترة (فئة/لمن/مناسبة)، ترتيب، صفحة منتج بالآراء والمنتجات المشابهة.
- سلة، كوبونات خصم، عرض "اشتري ٢ والتالتة هدية" للميكب، هدية مجانية فوق ١٠٠٠ ج، تغليف هدايا + كارت إهداء، نقاط ولاء.
- إتمام طلب توصيل (حسب المنطقة والوزن) أو استلام مجاني من فرعي جمصة.
- تتبع برمز سري عشوائي (128-بت) + رقم الطلب + التليفون — الرقم المتسلسل لوحده مش كفاية.
- طلباتي، تعديل/إلغاء الطلب قبل التجهيز، طلب استرجاع، المفضلة، بوكس الهدايا.
- صفحات: من نحن، الشروط، الشحن، الاسترجاع، الخصوصية، الأسئلة الشائعة، الفروع بالخريطة، العروض، المدونة.
- لوحة أدمن عربي: إحصائيات، طلبات، منتجات ومخزون لكل فرع، عملاء، أكواد، آراء، استرجاع، سلات متروكة، تقارير مالية، إدارة محتوى، صلاحيات، تصدير JSON.
- عربي RTL مع زر إنجليزي للواجهة الرئيسية، متجاوب موبايل ولابتوب.

**مش موجود (مستني الـBackend):**
- مفيش سيرفر ولا قاعدة بيانات ولا تسجيل دخول حقيقي — دخول الأدمن في الديمو محاكاة.
- مفيش دفع أونلاين (الدفع عند الاستلام نقداً فقط).
- مفيش إشعارات واتساب/SMS تلقائية ولا ربط شركة شحن ولا تطبيق موبايل.
- الـPIN الحقيقي والتجزئة (hash) والقفل بعد المحاولات الفاشلة شغل الـBackend (شوف جدول الأدمن).

## الجودة والاختبار

- اتختبر على سيرفر http ثابت (Live Server): تصفح المنتجات، السلة، طلب توصيل، طلب استلام، التتبع، لوحة الأدمن في وضع الديمو — شوف قسم "الاختبار" في رسالة التسليم.
- مفيش npm ولا build ولا اعتماد على Muse — HTML/CSS/JS عادي.
- الصور كلها داخل `assets/images/`، ومفيش روابط صور خارجية (غير رابط خرائط جوجل للفروع ورابط الواتساب).

## قبل النشر

1. بدّل الكتالوج الديمو بالحقيقي (الأسماء/الأسعار/الصور/المخزون).
2. أكّد تليفون ومواعيد الفرعين (حالياً الفرعان بنفس التليفون والمواعيد — غير مؤكد).
3. اربط الـBackend (شوف الجدول فوق) وبدّل `MODE` لـ `"api"`.
4. غيّر `https://example.com` في `index.html` و`robots.txt` و`sitemap.xml` للدومين الحقيقي.
5. فعّل الـPIN الحقيقي والقفل في الـBackend قبل أي طلبات حقيقية.
