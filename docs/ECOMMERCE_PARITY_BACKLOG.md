# Ecommerce Parity Backlog

این فایل نقشه اجرایی ارتقای فروشگاه به سطح فروشگاه‌های برتر است.
قاعده اجرا:

- هر مورد باید یکی از این وضعیت‌ها را داشته باشد: `نداریم`، `ضعیف/ناقص`، `در حال اجرا`، `تمام شد`.
- اجرا باید به‌ترتیب اولویت انجام شود.
- بعد از اتمام هر بخش کلی: `تست`، `دیباگ`، `commit`، `push`، `deploy server`.
- هیچ بخش نباید بدون معیار پذیرش بسته شود.

## فازها

1. `Phase 1` فروش و تبدیل
2. `Phase 2` صفحه محصول و اعتماد
3. `Phase 3` شخصی‌سازی و CRM
4. `Phase 4` سئو و محتوا
5. `Phase 5` عملیات، انبار و مارکت‌پلیس
6. `Phase 6` تحلیل، مانیتورینگ و AI governance
7. `Phase 7` رابط کاربری، موبایل و performance budget

## Legend

- `Impact`: `خیلی زیاد`، `زیاد`، `متوسط`
- `Effort`: `کم`، `متوسط`، `زیاد`
- `Priority`: `P0`، `P1`، `P2`

---

## Phase 1 - فروش و تبدیل

| Order | Item | Status | Priority | Impact | Effort | Acceptance |
|---|---|---|---|---|---|---|
| 1 | جست‌وجوی هوشمند واقعی با autocomplete قوی، غلط‌یاب، مترادف و ranking رفتاری | تمام شد | P0 | خیلی زیاد | زیاد | autocomplete سریع، fallback typo، ثبت analytics جست‌وجو |
| 2 | مرتب‌سازی و فیلتر پیشرفته‌تر: پرفروش‌ترین، محبوب‌ترین، سریع‌الارسال، بیشترین تخفیف، موجود در شعبه | تمام شد | P0 | خیلی زیاد | متوسط | sort/filter در store و search با داده معتبر — سریع‌الارسال به آیتم ۱۶ (ETA) و موجودی شعبه به آیتم ۱۷ موکول شد |
| 3 | مقایسه کالا برای کاربر نهایی | تمام شد | P1 | زیاد | متوسط | انتخاب 2 تا 4 کالا از کارت محصول، شمارنده در هدر و صفحه `/compare` با جدول مقایسه پایه |
| 4 | لیست علاقه‌مندی / ذخیره برای بعد | تمام شد | P1 | زیاد | متوسط | `save-for-later` در سبد + wishlist حساب‌محور با sync بین localStorage و کاربر + صفحه `/wishlist` |
| 5 | خرید مجدد سریع از سفارش‌های قبلی | تمام شد | P1 | زیاد | متوسط | دکمه خرید مجدد در صفحه سفارش‌ها و بازسازی مستقیم سبد از `invoice.lines` |
| 6 | باندل / خرید مکمل | ضعیف/ناقص | P1 | زیاد | زیاد | خرید مکمل روی PDP با افزودن گروهی آماده شد؛ تعریف باندل‌های صریح ادمینی و محاسبه مستقل قیمت/موجودی هنوز مانده است |
| 7 | cross-sell / upsell هوشمند در محصول، سبد و تسویه | تمام شد | P0 | خیلی زیاد | متوسط | پیشنهاد مرتبط با conversion measurable — داشبورد نمایش متریک‌ها با فاز ۶ می‌آید |
| 8 | هشدار کاهش قیمت | تمام شد | P1 | زیاد | متوسط | ثبت درخواست در PDP، trigger خودکار بعد از افت قیمت variant، نمایش در پنل ادمین و جلوگیری از تکرار با upsert |
| 9 | چک‌اوت کوتاه‌تر و سریع‌تر | تمام شد | P0 | خیلی زیاد | زیاد | کاهش مرحله‌ها و خطاهای checkout — prefill آدرس از آخرین سفارش برای کاربر لاگین‌شده |
| 10 | مهمان‌خرید حرفه‌ای با تبدیل نرم به حساب کاربری | تمام شد | P1 | زیاد | متوسط | guest checkout بدون لاگین، ساخت/بازیابی حساب سبک با شماره موبایل، و مشاهده سفارش‌ها بعد از ورود با همان شماره |

### Phase 1 rollout order

1. Search foundations
2. Filter/sort enrichment
3. Upsell/cross-sell
4. Wishlist / save-for-later
5. Checkout simplification
6. Price-drop alerts
7. Compare / rebuy / bundles

---

## Phase 2 - صفحه محصول و اعتماد

| Order | Item | Status | Priority | Impact | Effort | Acceptance |
|---|---|---|---|---|---|---|
| 11 | A/B نسخه‌های محتوای محصول | نداریم | P2 | متوسط | زیاد | experiment-safe content switching |
| 12 | ویدئوی محصول | تمام شد | P1 | زیاد | متوسط | فیلد `videoUrl` سرتاسری (مدل/zod/سرویس/فرم ادمین)؛ `ProductVideo` با lazy load (کلیک برای پخش) و پشتیبانی یوتیوب/آپارات/mp4؛ CSP frame-src/media-src به‌روزرسانی شد |
| 13 | FAQ اختصاصی هر محصول با UI بهتر | تمام شد | P1 | زیاد | متوسط | `ProductFaq` آکاردئون قابل استفاده روی PDP از همان دادهٔ `routeSeo.faq` که schema FAQPage را می‌سازد؛ محتوای صفحه و structured data واگرا نمی‌شوند |
| 14 | جدول مقایسه تنوع‌ها | تمام شد | P1 | زیاد | متوسط | `ProductVariantMatrix` روی PDP: جدول همه تنوع‌ها (ستون‌های attribute + قیمت + موجودی) با اسکرول افقی؛ فقط وقتی ۲+ تنوع و ۱+ attribute باشد |
| 15 | نمایش تاریخچه قیمت | تمام شد | P1 | زیاد | متوسط | مدل `price_history` + `priceHistoryService`؛ هر تغییر قیمت مؤثر در `patchVariant` snapshot می‌شود؛ PDP نمودار SVG روند قیمت + کمترین قیمت ۹۰ روز اخیر را نشان می‌دهد (تاریخچه از لحظه deploy انباشته می‌شود) |
| 16 | نمایش ETA دقیق بر اساس شهر/روش ارسال | تمام شد | P0 | خیلی زیاد | زیاد | `etaService` تخمین قطعی بر اساس آماده‌سازی + tier استانی (+ override اختیاری هر ردیف carrier)؛ در سبد خرید تاریخ دقیق تحویل و در PDP تخمین کلی نمایش داده می‌شود |
| 17 | نمایش موجودی شعبه‌ای برای کاربر نهایی | بلاک شده | P1 | زیاد | متوسط | نیازمند تصمیم محصولی: WMS فعلی فقط bin-level زیر یک انبار `MAIN` است و مفهوم «شعبهٔ خرده‌فروشی» با موجودی مستقل ندارد؛ نمایش balanceهای WMS کنار موجودی معتبر سایت ناقض «بدون تناقض» است. تا وقتی مدل شعبه واقعی + تضمین reconcile نباشد نباید داده جعلی نشان داد |
| 18 | نظرات پیشرفته با فیلتر مفیدترین/عکس/خریدار تاییدشده | تمام شد | P0 | خیلی زیاد | متوسط | فیلترها (خریدار تاییدشده/دارای متن/عکس/دیجی‌کالا) و سورت مفیدترین از قبل بود؛ حالا رأی واقعی «این نظر مفید بود؟» با شمارنده ذخیره‌شده (`helpfulCount`) + endpoint عمومی + guard لوکال‌استوریج اضافه شد و در sort مفیدترین دخیل است |
| 19 | Q&A مشتریان زیر محصول | تمام شد | P1 | زیاد | زیاد | مدل `product_questions` + سرویس؛ فرم ثبت پرسش عمومی روی PDP، نمایش پرسش‌های پاسخ‌داده‌شده، پنل ادمین `/admin/product-questions` برای پاسخ/رد/بازگردانی با audit log |
| 20 | سیستم نشان اعتماد داخلی | برگشت به بک‌لاگ | P1 | زیاد | متوسط | `ProductTrustBadges` ساخته شده بود ولی بازطراحی دیجی‌کالا آن را از PDP کنار گذاشت و کامپوننت حذف شد؛ برای چیدمان جدید باید از نو ساخته شود |
| 21 | سیاست مرجوعی و گارانتی واضح در صفحه محصول | تمام شد | P0 | زیاد | کم | باکس ثابت «ضمانت خرید و بازگشت» روی PDP با ۷ روز بازگشت، گارانتی (از فیلد guarantee محصول)، پرداخت امن و پشتیبانی |
| 22 | پیگیری سفارش بهتر با timeline دقیق | تمام شد | P0 | خیلی زیاد | متوسط | timeline سفارش حالا زمان دقیق هر مرحله (ثبت/آماده‌سازی/تحویل به پست/تحویل) را از progress timestamps نشان می‌دهد |

### Phase 2 rollout order

1. Review system + trust blocks
2. ETA + branch stock
3. Price history
4. FAQ + Q&A
5. Variant comparison + video
6. Experimentation

---

## Phase 3 - شخصی‌سازی و CRM

| Order | Item | Status | Priority | Impact | Effort | Acceptance |
|---|---|---|---|---|---|---|
| 23 | پیشنهاد شخصی‌سازی‌شده بر اساس رفتار، جست‌وجو، خرید و شهر | نداریم | P1 | زیاد | زیاد | recommendation service با fallback |
| 24 | صفحه اصلی داینامیک برای کاربران مختلف | نداریم | P2 | زیاد | زیاد | homepage slots by audience |
| 25 | کمپین‌های سگمنت‌شده | نداریم | P1 | زیاد | زیاد | segment definitions + campaign targetting |
| 26 | کوپن و پیشنهاد هوشمند بر اساس احتمال خرید | نداریم | P2 | زیاد | زیاد | coupon decision rules |
| 27 | اتوماسیون ایمیل/پیامک/بله/واتساپ رفتاری | ضعیف/ناقص | P1 | زیاد | زیاد | event-driven notification flows |
| 28 | کد تخفیف با سناریوهای حرفه‌ای | ضعیف/ناقص | P0 | خیلی زیاد | متوسط | first-order/cart-recovery/category/vendor scopes |
| 29 | برنامه وفاداری، امتیاز، کیف پول، سطح مشتری | نداریم | P1 | زیاد | زیاد | wallet/points lifecycle |
| 30 | ریفرال واقعی با لینک دعوت و پاداش | نداریم | P2 | متوسط | زیاد | referral attribution + rewards |
| 31 | abandoned cart چندمرحله‌ای و سنجش‌پذیر | نداریم | P0 | خیلی زیاد | متوسط | staged reminders + reporting |
| 32 | سینک تبلیغاتی کامل‌تر با GA4/Meta/Google Ads/CAPI | ضعیف/ناقص | P1 | زیاد | زیاد | event mapping and attribution health |

---

## Phase 4 - سئو و محتوا

| Order | Item | Status | Priority | Impact | Effort | Acceptance |
|---|---|---|---|---|---|---|
| 33 | لندینگ‌های اتومات ولی کنترل‌شده برای intentهای تجاری بیشتر | ضعیف/ناقص | P1 | زیاد | زیاد | governed landing generation |
| 34 | schema کامل‌تر: product, review, faq, breadcrumb, organization, shipping/return policy | ضعیف/ناقص | P0 | خیلی زیاد | متوسط | valid schema on key templates |
| 35 | مدیریت canonical / faceted SEO حرفه‌ای‌تر | ضعیف/ناقص | P0 | خیلی زیاد | زیاد | canonical/noindex rules for filtered pages |
| 36 | لینک‌سازی داخلی بر اساس موجودی و سود | نداریم | P1 | زیاد | متوسط | internal link suggestions / placement |
| 37 | guardrail سئو برای duplicate, thin content, wrong noindex, cannibalization | ضعیف/ناقص | P0 | خیلی زیاد | زیاد | automated alerts and remediation queue |

---

## Phase 5 - عملیات، انبار و مارکت‌پلیس

| Order | Item | Status | Priority | Impact | Effort | Acceptance |
|---|---|---|---|---|---|---|
| 38 | پیش‌بینی تقاضا و سفارش‌گذاری هوشمند | تمام شد | P2 | زیاد | زیاد | forecast ۳۰ روزه، روز پوشش موجودی، نقطه سفارش و مقدار پیشنهادی تامین در گزارش فروش و CSV خروجی قابل استفاده است |
| 39 | reorder point حرفه‌ای بر اساس فروش واقعی | تمام شد | P1 | زیاد | متوسط | گزارش فروش ادمین سرعت فروش، forecast ۳۰ روزه، روز پوشش موجودی، نقطه سفارش و مقدار پیشنهادی تامین را با آستانه‌های قابل تنظیم نشان می‌دهد |
| 40 | تحلیل سود در سطح کالا/واریانت/مارکت‌پلیس | تمام شد | P0 | خیلی زیاد | زیاد | فیلد بهای تمام‌شده واریانت، ویرایش ادمین، سود ناخالص/درصد margin و وضعیت کم‌سود/زیان/بدون بها در گزارش فروش |
| 41 | هشدار anomaly برای قیمت/موجودی/رزرو/لغو سفارش | تمام شد | P0 | خیلی زیاد | متوسط | هشدار Bale/ErrorLog برای تغییر بزرگ موجودی، oversell مارکت‌پلیس، اختلاف ledger، ریسک رزرو و وضعیت frozen فعال در مارکت‌پلیس‌ها |
| 42 | داشبورد SLA برای تیم ارسال/پشتیبانی/تامین | تمام شد | P1 | زیاد | متوسط | داشبورد ادمین breachهای شروع‌نشده، آماده‌سازی دیرکرد، ارسال/تحویل دیرکرد و پرداخت معلق قدیمی را با لینک پیگیری سفارش‌ها نشان می‌دهد |
| 43 | batch actionهای قوی‌تر روی کالا، قیمت، تخفیف، وضعیت و اتصال مارکت‌پلیس‌ها | تمام شد | P1 | زیاد | متوسط | bulk edit امن با audit log، reason اجباری برای موجودی، صف serial برای push موجودی و remediation صفر کردن ردیف‌های frozen مارکت‌پلیس |

---

## Phase 6 - تحلیل، مانیتورینگ و AI governance

| Order | Item | Status | Priority | Impact | Effort | Acceptance |
|---|---|---|---|---|---|---|
| 44 | conversion funnel کامل | نداریم | P0 | خیلی زیاد | زیاد | funnel by device/channel/page |
| 45 | cohort analysis و RFM segmentation | نداریم | P1 | زیاد | زیاد | reusable segments |
| 46 | heatmap / session replay | نداریم | P2 | متوسط | متوسط | privacy-safe integration |
| 47 | تحلیل سرچ داخلی | ضعیف/ناقص | P0 | خیلی زیاد | متوسط | queries with no-result/low-conversion reports |
| 48 | هشدار افت فروش/CTR/موجودی/CWV به‌صورت proactive | ضعیف/ناقص | P0 | خیلی زیاد | متوسط | alert thresholds and channels |
| 49 | monitoring هزینه AI به تفکیک feature/endpoint/provider/model | نداریم | P0 | خیلی زیاد | متوسط | AI cost dashboard + per-feature counters |
| 50 | budget guardrail برای هر فیچر AI | نداریم | P0 | خیلی زیاد | زیاد | hard/soft limits and fail-safe behavior |
| 51 | cache hit dashboard برای AI | نداریم | P1 | زیاد | کم | cache hit/miss/avoidance visible |
| 52 | fallback chain هوشمند بین provider/modelها | ضعیف/ناقص | P1 | زیاد | متوسط | graceful fallback without chaos |
| 53 | evaluation loop برای سنجش کیفیت خروجی AI | نداریم | P1 | زیاد | زیاد | score/eval dataset + regressions |
| 54 | prompt versioning و rollback | نداریم | P1 | زیاد | متوسط | version registry + revert path |
| 55 | human approval queue برای خروجی‌های حساس AI | نداریم | P1 | زیاد | زیاد | review queue + audit trail |

---

## Phase 7 - رابط کاربری، موبایل و performance

| Order | Item | Status | Priority | Impact | Effort | Acceptance |
|---|---|---|---|---|---|---|
| 56 | PWA واقعی‌تر | ضعیف/ناقص | P2 | متوسط | زیاد | installability + offline basics |
| 57 | bottom navigation بهتر برای موبایل | نداریم | P1 | زیاد | متوسط | mobile nav with analytics |
| 58 | quick add to cart از لیست‌ها | نداریم | P1 | زیاد | متوسط | add-to-cart without PDP |
| 59 | sticky cart / sticky buy box | نداریم | P1 | زیاد | کم | sticky CTA on mobile/product |
| 60 | performance budget برای صفحات اصلی و product pages | نداریم | P0 | خیلی زیاد | متوسط | explicit budgets + alerts |

---

## Current execution order

### Track A - فوری و سودآور

1. جست‌وجوی هوشمند
2. فیلتر و sort پیشرفته
3. upsell / cross-sell
4. چک‌اوت کوتاه‌تر
5. نظرات پیشرفته
6. ETA و موجودی شعبه‌ای
7. schema کامل‌تر
8. faceted/canonical SEO
9. anomaly alerts
10. AI cost monitoring + budget guardrail

### Track B - زیرساخت و اعتماد

11. wishlist
12. price history
13. FAQ / Q&A
14. trust badges
15. timeline سفارش
16. abandoned cart
17. کد تخفیف حرفه‌ای
18. margin dashboard
19. SLA dashboard
20. performance budget

---

## Done recently

- `[Done]` ویدئوی محصول (آیتم ۱۲): فیلد `videoUrl` به‌صورت سرتاسری اضافه شد (مدل Product + `ProductSchema` interface، `productZod`، `productService` create/update، فرم ادمین: schema/types/helpers/controller/view + `wizard.tsx`، normalizer/dto). `ProductVideo` روی PDP کارت پخش سبک نشان می‌دهد و فقط بعد از کلیک iframe/video سنگین را mount می‌کند (بدون هزینهٔ LCP)؛ یوتیوب، آپارات و فایل mp4/webm پشتیبانی می‌شوند. CSP در `next.config.ts` برای `frame-src` (یوتیوب/آپارات) و `media-src https:` به‌روزرسانی شد؛ تست‌های build-guard سبز.
- `[Done]` پرسش و پاسخ مشتریان (آیتم ۱۹): مدل `product_questions` (pending→answered/rejected) + `questionService`. عمومی: `POST /api/product-questions` (guard نرخ) برای ثبت، `GET` برای پرسش‌های پاسخ‌داده‌شده؛ `ProductQuestions` روی PDP هم پرسش‌های پاسخ‌داده را نشان می‌دهد هم فرم ثبت پرسش دارد. ادمین: `/admin/product-questions` با تب‌های در‌انتظار/پاسخ‌داده/رد، ثبت پاسخ و انتشار، رد و بازگردانی؛ endpointهای `manage` و `[id] PATCH` با `requirePermission` + audit log؛ آیتم منو در پنل اضافه شد.
- `[Done]` FAQ محصول با UI (آیتم ۱۳): پیش‌تر فقط JSON-LD بود؛ حالا `ProductFaq` همان جفت‌های پرسش/پاسخ تاییدشده (`routeSeo.faq`) را به‌صورت آکاردئون قابل استفاده زیر PDP نمایش می‌دهد. یک منبع داده برای هم UI و هم schema، پس هیچ واگرایی رخ نمی‌دهد.
- `[Done]` تاریخچه قیمت (آیتم ۱۵): مدل append-only `price_history` + `priceHistoryService` (`recordPriceSnapshot`/`getProductPriceHistory`). هوک در `patchVariant`: هر بار قیمت مؤثر (offer-adjusted) تغییر کند (بالا یا پایین) یک snapshot ثبت می‌شود. `ProductPriceHistory` روی PDP نمودار SVG درون‌خطی روند قیمت + کمترین/بیشترین و نشان «کمترین قیمت اخیر» را نشان می‌دهد؛ فقط با ۲+ نقطه رندر می‌شود. ⚠️ تاریخچه از لحظه deploy به بعد انباشته می‌شود (دادهٔ گذشته وجود ندارد).
- `[Done]` جدول مقایسه تنوع‌ها (آیتم ۱۴): `ProductVariantMatrix` روی PDP همه تنوع‌های همان کالا را در یک جدول اسکرول‌پذیر با ستون‌های attribute + قیمت (+درصد تخفیف) + وضعیت موجودی کنار هم می‌گذارد. فقط وقتی ۲+ تنوع و ۱+ attribute متمایز باشد رندر می‌شود.
- `[برگشت به بک‌لاگ]` نشان اعتماد داخلی (آیتم ۲۰): `ProductTrustBadges` نشان‌ها را از داده واقعی می‌ساخت، ولی بازطراحی دیجی‌کالا آن را از PDP کنار گذاشت و کامپوننت در `801a238` حذف شد. الان معادلش روی صفحهٔ محصول وجود ندارد؛ اگر لازم است باید در چیدمان جدید (احتمالاً کنار `ProductPolicyBox`) از نو ساخته شود.
- `[Done]` ETA دقیق (آیتم ۱۶): `src/services/orders/etaService.ts` تخمین قطعی و صادقانه تحویل را می‌سازد: روزهای آماده‌سازی (موجودی + cutoff ساعت ۱۴) + transit بر اساس tier استان مقصد نسبت به مبدأ (`SHIP_ORIGIN_PROVINCE`، پیش‌فرض تهران)، با رد کردن جمعه‌ها. فیلدهای اختیاری `etaDaysMin/Max` روی هر ردیف carrier (مدل + zod) امکان override ادمینی می‌دهند. eta در `quoteShipping` → `computePricing` → `priceCartAction` جریان دارد و در `CartSummary` تاریخ دقیق تحویل نمایش داده می‌شود. روی صفحهٔ محصول استان مقصد هنوز معلوم نیست، پس بازهٔ سراسری در ردیف «ارسال» باکس خرید (`ProductBuyBoxRows`) نشان داده می‌شود؛ محاسبه سمت سرور در `loadProductDetail` انجام می‌شود و از راه `ProductDetailData.deliveryEta` پایین می‌آید تا cutoff ساعت ۱۴ بین سرور و کلاینت اختلاف نسازد. تست واحد: `tests/eta-service.test.ts` (۶ کیس).
- `[Done]` رأی مفید بودن نظر (آیتم ۱۸): فیلد `helpfulCount` به مدل `ProductReview` اضافه شد؛ endpoint عمومی `POST /api/reviews/[id]/helpful` شمارنده را برای نظرهای منتشرشده افزایش می‌دهد؛ کامپوننت `ReviewHelpfulButton` با guard لوکال‌استوریج جلوی رأی تکراری را می‌گیرد و شمارنده را نمایش می‌دهد؛ `helpfulCount` در محاسبه `helpfulScore` (سورت مفیدترین) وزن می‌گیرد.
- `[Done]` سیاست مرجوعی/گارانتی واضح (آیتم ۲۱): کامپوننت `ProductPolicyBox` روی PDP اضافه شد؛ چهار بند شفاف «۷ روز ضمانت بازگشت»، «گارانتی/اصالت کالا» (متن گارانتی محصول از `guarantee` سرفیس می‌شود)، «پرداخت امن» و «پشتیبانی پس از خرید». `guarantee` به `ProductDetailData` اضافه شد. در هر دو حالت موجود/ناموجود PDP نمایش داده می‌شود.
- `[Done]` timeline دقیق سفارش (آیتم ۲۲): `OrderProgress` حالا زمان هر مرحله را از `progress.inProgressAt/packagedPostedAt/orderFinishedAt` و زمان ثبت سفارش را از `createdAt` نمایش می‌دهد؛ زیر هر مرحله فعال تاریخ/ساعت شمسی درج می‌شود.
- `[Done]` چک‌اوت سریع‌تر: prefill خودکار آدرس تحویل از آخرین سفارش کاربر لاگین‌شده (`latestAddressSnapshotForUser` در invoiceService + اکشن سرور `loadSavedAddressAction`)؛ هرگز آدرس موجود را بازنویسی نمی‌کند، پس مرحله آدرس برای مشتری تکراری به یک تأیید ساده تبدیل می‌شود.
- `[Done]` هشدار کاهش قیمت: فرم PDP حالا بین «اطلاع موجودی» و «اطلاع کاهش قیمت» سوییچ می‌کند؛ درخواست‌ها با `kind=price_drop` ذخیره می‌شوند؛ افت واقعی قیمت variant در `patchVariant` به‌صورت خودکار اعلان‌ها را شلیک می‌کند؛ پنل ادمین و CSV هم نوع اعلان و قیمت هدف را نشان می‌دهند.
- `[Done]` save-for-later سبد: آیتم‌های سبد را می‌توان برای بعد ذخیره کرد و دوباره به سبد برگرداند؛ state در همان `CartProvider` نگه‌داری می‌شود تا با سبد اصلی تناقض نداشته باشد.
- `[Done]` upsell/cross-sell هوشمند: سرویس co-purchase از فاکتورها (`recommendationService`)؛ پیشنهادهای سبد حالا شخصی‌سازی‌شده (هم‌خرید → هم‌دسته → curated قبلی به‌عنوان پرکننده) با تگ `algo` روی هر آیتم؛ boost هم‌خرید در «محصولات مشابه» PDP؛ متریک impression/add در `recommendation_metrics` برای سنجش conversion هر الگوریتم.
- `[Done]` سورت صفحه جست‌وجو (تب کالاها): ارزان‌ترین/گران‌ترین/بیشترین تخفیف/جدیدترین با فیلدهای `price/discountPercent/inStock` در `SearchDocument`. ⚠️ بعد از deploy باید `npm run search:rebuild` روی سرور اجرا شود تا فیلدهای قیمت پر شوند (تا آن موقع sortهای قیمتی محصولات قدیمی را آخر لیست می‌گذارند).
- `[Done]` autocomplete جست‌وجو: endpoint جدید `/api/search/suggest` (پیشنهاد عنوان محصول/دسته/صفحه + کوئری‌های محبوب از `SearchQueryMetric`)، dropdown زنده با debounce و کیبورد در `SearchBox` (فقط storefront با prop اختیاری `suggest`). محدودیت شناخته‌شده: غلط‌یاب هنوز فقط مترادف/token-drop است، نه edit-distance واقعی.
- `[Done]` بهینه‌سازی LCP صفحه اصلی و preload دقیق‌تر
- `[Done]` انتقال پنل ربات بله به بخش توسعه‌دهنده
- `[Done]` کش و dedupe برای مسیرهای پرمصرف AI
- `[Done]` مقایسه کالا برای کاربر نهایی: دکمه «مقایسه» روی کارت‌ها اضافه شد؛ هدر دسکتاپ/موبایل شمارنده مقایسه را نشان می‌دهد؛ صفحه عمومی `/compare` تا ۴ کالا را با قیمت، موجودی، برند، دسته، SKU، تنوع منتخب و مشخصات پایه کنار هم نمایش می‌دهد.
- `[Done]` خرید مجدد سریع: در صفحه سفارش‌ها دکمه «خرید مجدد» اضافه شد؛ اقلام هر سفارش از روی `invoice.lines` بدون fetch اضافه دوباره به سبد بازسازی می‌شوند؛ برای اقلام ناقص هم هشدار واضح به کاربر داده می‌شود.
- `[Partial]` خرید مکمل / باندل: در صفحه محصول باکس «خرید مکمل پیشنهادی» اضافه شد؛ کالاهای مکمل از سیگنال co-purchase/category لود می‌شوند، چندقلمی انتخاب می‌شوند، جمع قیمت/صرفه‌جویی نشان داده می‌شود و با یک دکمه گروهی به سبد می‌روند. باندل‌های صریحِ قابل تعریف در پنل ادمین هنوز پیاده نشده‌اند.
- `[Done]` guest checkout: قیمت‌گیری و ثبت سفارش دیگر به لاگین سخت وابسته نیست؛ برای مهمان یک حساب سبک بر اساس شماره موبایل ساخته/بازیابی می‌شود، سفارش به همان کاربر وصل می‌ماند، و پس از ورود با همان شماره تاریخچه سفارش‌ها قابل مشاهده است. در UI سبد هم توضیح شفاف «خرید مهمان» اضافه شد.
- `[Done]` wishlist حساب‌محور: علاقه‌مندی‌ها دیگر فقط localStorage نیستند؛ برای کاربر لاگین‌شده روی سرور ذخیره می‌شوند، هنگام ورود با نسخه محلی merge می‌شوند، صفحه `/wishlist` اضافه شد و از drawer حساب هم در دسترس است.
- `[Done]` هلو / API و امنیت: APIهای `/api/holoo/*` از مجوز عمومی سفارش جدا شدند و حالا روی `holoo:read` و `holoo:write` کنترل می‌شوند؛ رجیستری مجوزها و تست‌های security guard هم این قرارداد را enforce می‌کنند.
- `[Done]` هلو / مانیتورینگ: عقب‌ماندگی ثبت فاکتورهای سایت، مارکت‌پلیس و برگشتی در health sweep هلو محاسبه می‌شود، در `/api/sync/metrics` به‌صورت Prometheus aggregate منتشر می‌شود، و روی داشبورد اصلی ادمین هشدار عملیاتی دارد.
- `[Done]` API و امنیت: route عمومی metrics در production بدون `METRICS_TOKEN` بسته می‌شود تا endpoint whitelisted بدون محافظ در محیط واقعی باز نماند.
- `[Done]` کارایی: queryهای گزارش ثبت فاکتور هلو با ایندکس‌های ترکیبی `status + createdAt`، `serviceId + vendorId + createdAt` و `service + vendorId + id` پشتیبانی شدند.
- `[Done]` ادمین و UI/UX: کنترل‌های مارکت‌پلیس در صفحه تنوع‌ها به guard responsive قبلی برگشتند تا ستون‌ها و badgeها در عرض کم جدول را به‌هم نریزند.

---

## Working rules for every section

1. قبل از شروع: audit کد موجود
2. پیاده‌سازی
3. تست فنی
4. دیباگ
5. build
6. commit
7. push
8. deploy server
9. ثبت نتیجه در همین فایل
