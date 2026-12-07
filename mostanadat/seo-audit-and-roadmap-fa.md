# بررسی کامل سیستم سئو — مشکلات، باگ‌ها و نقشه‌ی راه ارتقا

> تاریخ بررسی: ۱۴۰۵/۰۴/۰۷ (2026-06-28)
> دامنه‌ی بررسی: موتور سئوی خودکار، اودیت، یکپارچگی Google Search Console، سایت‌مپ، robots، رندر متادیتا و JSON-LD، تشخیص ترند، صفحات فرود مناسبتی.

## جمع‌بندی اجرایی

سیستم سئو **سطحی نیست**؛ معماری‌اش بالغ است: موتور خودکار با اودیت قطعی (۰..۱۰۰)، یکپارچگی واقعی با GSC، Indexing API، تشخیص ترند با LLM، صفحات فرود مناسبتی و تسک‌های قابل‌برگشت (revert). اما چند **باگ جدی** باعث می‌شود بخشی از این کار اصلاً به گوگل نرسد، و چند شکاف مهم در چرخه‌ی feedback و سئوی فنی وجود دارد.

نقشه‌ی فایل‌های کلیدی:

| نقش | فایل |
|---|---|
| موتور اصلی (batch، body rewrite، landing) | `src/services/seo/seoEngine.ts` |
| اودیت قطعی (امتیازدهی) | `src/services/seo/seoAudit.ts` |
| لایه‌ی LLM (DeepSeek) | `src/services/seo/seoLlm.ts` |
| بارگذاری موجودیت‌ها + overlay اورراید | `src/services/seo/seoEntities.ts` |
| حل متادیتای روت | `src/services/seo/metaResolve.ts` |
| ساخت متادیتای صفحه | `src/services/seo/metadataGenerator.ts` |
| تشخیص ترند/کلمات کلیدی | `src/services/seo/trendEngine.ts` |
| یکپارچگی GSC + Indexing + Inspection | `src/services/seo/searchConsole.ts` |
| سایت‌مپ نِیتیو Next | `src/app/sitemap.ts` |
| سایت‌مپ دستی (تکراری) | `src/services/seo/sitemapGenerator.ts` |
| robots | `src/app/robots.ts` |
| ورکر کرون | `src/app/api/sync/seo/run/route.ts` + `cron.sh` |

---

## 🔴 باگ‌های بحرانی (اثر مستقیم روی رتبه)

### ۱. اوررایدهای دسته‌بندی هیچ‌وقت به صفحه نمی‌رسند — مهم‌ترین باگ
موتور، اوررایدِ دسته را با کلید `slug` (تک‌بخش) می‌نویسد، ولی صفحه‌ی عمومی با `path` (زنجیره‌ی کامل اجداد) می‌خواند.

- **نوشتن:** `seoEntities.ts:65` → ``slug: `/store/${c.slug}` ``
- **خواندن:** `src/app/(public)/store/[...slug]/page.tsx:62` → ``slug: `/store/${context.active.path}` ``
- در مدل `Category.ts:28`، `path` یکتا و زنجیره‌ی کامل است (مثلاً `لوازم-برقی/موبایل`) ولی `slug` فقط `موبایل`.

**اثر:** برای هر دسته‌ی غیرریشه، عنوان/توضیحاتی که موتور و LLM می‌سازند روی صفحه ظاهر نمی‌شود؛ کار و هزینه‌ی DeepSeek هدر می‌رود.
**اصلاح:** در `loadSeoEntities` کلید دسته را از `c.path` بساز، نه `c.slug`.

### ۲. ساب‌میت سایت‌مپ و URL Inspection در کرون اجرا نمی‌شوند
کد `?inspect=1` و `?sitemap=1` در ورکر پیاده شده (`run/route.ts:40-55`) ولی کرون فقط `seo`، `seo trends`، `seo content` را صدا می‌زند و هیچ‌کدام این پرچم‌ها را ندارند (`cron.sh`).

**اثر:**
- وضعیت ایندکس واقعی صفحات هرگز به‌روز نمی‌شود → سیگنال `crawled_not_indexed` که کل اولویت‌بندی موتور رویش بنا شده، همیشه خالی می‌ماند.
- سایت‌مپ هیچ‌وقت خودکار به گوگل ساب‌میت نمی‌شود.

**اصلاح:** پاس روزانه (`seo content`) باید پشت‌صحنه به `?suggest=1&landing=1&inspect=1&sitemap=1` بخورد. مستندِ خودِ پروژه در `SEARCH_CONSOLE_SETUP.md:51` همین را می‌گوید؛ فقط `cron.sh` عقب مانده.

### ۳. دو سایت‌مپ موازی و واگرا
- `src/app/sitemap.ts` (نِیتیو Next؛ چیزی است که `/sitemap.xml` واقعاً سرو می‌کند) — دسته‌ها را با `path` و اولویت ثابت می‌دهد.
- `src/services/seo/sitemapGenerator.ts` — یک XML دستی با اولویت‌گذاری بر اساس امتیاز سئو (`priorityWithScore`) می‌سازد، ولی **دسته‌ها را اصلاً ندارد** و مشخص نیست از کجا سرو می‌شود.

**اثر:** منطق هوشمند امتیاز و فیلتر `noindex` در دو فایل تکراری/واگراست.
**اصلاح:** یکی را نگه دار؛ پیشنهاد: منطق `priorityWithScore` را به `app/sitemap.ts` منتقل کن و فایل دستی را حذف کن.

---

## 🟠 شکاف‌های مهم

### ۴. `noindex` خودکار هیچ‌وقت ست نمی‌شود
سرتاسر کد طوری طراحی شده که انگار موتور می‌تواند صفحات بی‌کیفیت/تکراری را `noindex` کند (سایت‌مپ فیلترش می‌کند، `mergeForWrite` حفظش می‌کند) ولی **هیچ مسیری `noindex: true` نمی‌نویسد**. صفحات نازکِ بی‌ارزش همچنان ایندکس می‌شوند و crawl-budget می‌سوزانند.

### ۵. کلمات کلیدی وقتی هیچ تطبیقی نیست، نامرتبط می‌شوند
در `trendEngine.ts:206` (`getActiveKeywords`)، اگر هیچ کلمه‌ای با دسته‌های یک محصول هم‌پوشانی نداشته باشد، باز هم پرامتیازترین ترندهای عمومی (مثلاً «هدیه یلدا») به محصولِ بی‌ربط تزریق می‌شوند.
**اصلاح:** وقتی `overlap=0` است، کلمات مناسبتی فقط در صورت تطبیق دسته اعمال شوند.

### ۶. محصول/مقاله از اودیت ساختاریافته معاف‌اند ولی کیفیتش چک نمی‌شود
`rendersOwnStructuredData` به محصول/بلاگ ۲۰ امتیاز رایگان می‌دهد (`seoEngine.ts:45`)، با فرض اینکه JSON-LD خودشان غنی است. ولی محصول بدون قیمت یا بدون `aggregateRating` همان امتیاز را می‌گیرد. اودیت، کیفیت واقعی structured data را نمی‌سنجد.

### ۷. تصویر OG اختصاصی برای محصولات تولید نمی‌شود
متادیتا فقط بندانگشتی محصول را OG می‌کند (درست، ولی حداقلی). تصویر OG اختصاصی (با قیمت/عنوان) برای CTR شبکه‌های اجتماعی ارزش بالایی دارد.

---

## 🟡 نکات کوچک‌تر

- **robots.ts:** قانون `GPTBot` فقط `/admin/` را بلاک می‌کند ولی `/api/` و `/_next/` را نه (ناسازگار با قانون `*`).
- **مسیرهای پارامتری:** `?page=` و فیلترها در robots بلاک نشده‌اند؛ canonical درست است (خوب) ولی crawl-budget همچنان می‌سوزد.
- **استخراج JSON با LLM شکننده است:** `extractJson` در `seoLlm.ts` با خروجی ناقص خطا می‌دهد و کل تسک fail می‌شود؛ یک fallback (عنوان موجود + truncate) بهتر از fail کامل است.
- **`lastmod` دسته‌ها در سایت‌مپ:** `new Date()` (همیشه «الان») است (`sitemap.ts:64`) → گوگل آن را نویز می‌بیند؛ باید `updatedAt` واقعی باشد.

---

## 🚀 ارتقاها و ایده‌ها (به ترتیب بازده)

### بُردهای سریع
1. **اسکیمای `FAQPage` خودکار** — LLM از محتوای محصول/مقاله چند پرسش‌وپاسخ بسازد و به‌صورت `FAQPage` JSON-LD رندر شود → rich snippet و CTR بالاتر. زیرساخت (seoLlm + SeoTask) آماده است.
2. **لینک‌سازی داخلی خودکار** — در بازنویسی بدنه، نام محصولات/دسته‌های مرتبط را به لینک داخلی تبدیل کن. یکی از قوی‌ترین و ارزان‌ترین اهرم‌ها؛ کاتالوگ کامل در دیتابیس موجود است.
3. **اسکیمای `Organization` + `sameAs`** — در `layout.tsx` فقط `WebSite` رندر می‌شود. افزودن `Organization` با لوگو/تماس/شبکه‌های اجتماعی → احتمال Knowledge Panel برند.
4. **`lastmod` واقعی برای دسته‌ها** (به نکات کوچک بالا مرتبط).

### ارتقاهای متوسط
5. **حلقه‌ی یادگیری CTR (مهم)** — CTR قبل/بعد را از GSC مقایسه کن؛ اگر تغییر عنوان CTR را بدتر کرد، خودکار revert کن. الان موتور تغییر می‌دهد ولی **هیچ‌وقت یاد نمی‌گیرد تغییرش کار کرد یا نه** — این تنها بخش غایب چرخه‌ی feedback است.
6. **تشخیص هم‌نوع‌خواری کلمات کلیدی (cannibalization)** — از `topQueries` per-page، صفحاتی که روی یک کوئری با هم رقابت می‌کنند را پیدا کن و به ادمین هشدار بده یا canonical را به قوی‌ترین بده.
7. **مانیتورینگ Core Web Vitals** — از PageSpeed Insights API / CrUX، صفحات کند را در داشبورد سئو نشان بده (فاکتور رتبه‌ی مستقیم گوگل). الان هیچ سنجش سرعتی نیست.
8. **`ImageObject` + alt-text خودکار** — LLM alt سئوشده بسازد + اسکیمای تصویر → ترافیک از Google Images.
9. **صفحه‌ی فرود برای «query فرصت»** — `loadRankOpportunities` کوئری‌های گیرکرده در position ۵–۱۵ را می‌دهد؛ برای پرتقاضاترین‌هایی که صفحه‌ی اختصاصی ندارند، خودکار landing بساز (الان landing فقط برای occasion است).

### استراتژیک (بلندمدت)
10. **سئوی موتورهای جنریتیو (GEO / AI search)** — محتوای پرسش‌محور ساختاریافته، `Speakable` schema، فایل `llms.txt`.
11. **هاب‌های موضوعی (Topic Clusters)** — صفحات «هاب» برای موضوعات بزرگ که به محصولات/مقالات مرتبط لینک می‌دهند → topical authority.
12. **پیش‌سازی ترند فصلی** — `trendEngine` ۶۰ روز جلوتر را می‌بیند؛ صفحات مناسبتی را چند هفته زودتر بساز و ایندکس کن تا هنگام اوج تقاضا، رتبه گرفته باشند.

---

## ترتیب پیشنهادی اقدام

1. **فاز ۱ (کم‌ریسک، اثر فوری):** باگ‌های #۱، #۲، #۳ + بُردهای سریع #۱، #۳، #۴. ✅ **انجام شد**
2. **فاز ۲ (چرخه‌ی feedback):** ارتقا #۵ (حلقه‌ی یادگیری CTR) + شکاف #۴ (`noindex` خودکار). ✅ **انجام شد**
3. **فاز ۳ (رشد):** لینک‌سازی داخلی #۲ و صفحه‌ی فرصت‌محور #۹. ✅ **انجام شد**
4. **فاز ۴ (استراتژیک):** #۱۰ (GEO/AI search) ✅ **انجام شد** · #۱۱ (هاب موضوعی) و #۱۲ (پیش‌سازی فصلی) باقی‌مانده.

---

## وضعیت پیاده‌سازی

### فاز ۱ ✅ (commit `f8cbd2f`)
- باگ #۱ (کلید اورراید دسته `path`)، #۲ (پرچم‌های کرون `inspect`/`sitemap`)، #۳ (ادغام سایت‌مپ + حذف فایل مرده).
- بُرد سریع: `lastmod` واقعی دسته‌ها، اسکیمای `Organization`+`sameAs`، اسکیمای `FAQPage` خودکار (تولید LLM → پیشنهاد قابل‌تأیید → رندر در صفحه‌ی محصول).

### فاز ۲ ✅
- **شکاف #۴ — `noindex` خودکار:** `suggestNoindexForDeadPages` صفحات «crawled/discovered – not indexed» با impression ناچیز (≤۳) را به‌صورت پیشنهادِ قابل‌تأیید `noindex_page` علامت می‌زند. apply/revert کامل، در صف بازبینی ادمین.
- **ارتقا #۵ — حلقه‌ی یادگیری CTR:** هنگام تغییر متا، CTR پایه روی تسک ذخیره می‌شود (`metrics.baselineCtr`). `evaluateMetaOutcomes` بعد از ۱۴ روز و حداقل ۳۰ impression، CTR فعلی را با پایه مقایسه می‌کند؛ اگر >۲۰٪ بدتر شده باشد **خودکار revert** می‌کند و صفحه را `manual` می‌کند تا دوباره دستکاری نشود. در پاس روزانه‌ی کرون (`?suggest=1`) اجرا می‌شود.

### فاز ۳ ✅
- **ارتقا #۹ — صفحه‌ی فرود فرصت‌محور:** `generateOpportunityLandings` از `loadRankOpportunities` کوئری‌های position ۵–۱۵ با impression واقعی را می‌گیرد و برای آن‌هایی که صفحه‌ی اختصاصی ندارند (و روی روت عمومی مثل `/store` رتبه گرفته‌اند، نه صفحه‌ی محصول/page موجود → جلوگیری از cannibalization) صفحه‌ی فرود **draft** اختصاصی می‌سازد. در پاس کرون با `?landing=1` و GSC فعال. revert صفحه را archive می‌کند.
- **ارتقا #۲ — لینک‌سازی داخلی خودکار:** در بازنویسی بدنه‌ی **بلاگ/page** (که محتوایشان HTML رندر می‌شود، برخلاف توضیحات محصول که plain-text است)، فهرستی از لینک‌های داخلی واقعی (دسته‌ها + محصولات اخیر) به LLM داده می‌شود و فقط همان‌ها مجازند. یک **سانیتایزر دفاعی** (`sanitizeInternalLinks`) هر `<a>` خارج از allowlist را به متن ساده تبدیل می‌کند (ضد لینک ساختگی/بیرونی). تست واحد دارد.

### فاز ۴ — بخش اول ✅ (#۱۰ GEO/AI search)
- **روت `/llms.txt`:** نقشه‌ی markdown دینامیک از داده‌ی واقعی فروشگاه (برند، دسته‌های سطح‌بالا، محصولات پرطرفدار، مقالات، صفحات) برای دستیارهای هوش مصنوعی (ChatGPT/Perplexity/Gemini/Claude). مثل `robots.ts`/`sitemap.ts`: route handler با `text/plain`، فقط از cache loaders، با fallback امن. کش ۱ ساعته.
- **اسکیمای Speakable:** به `BlogPosting` JSON-LD اضافه شد؛ با `xpath` به `h1` و پاراگراف اول مقاله (نه کلاس‌های ناپایدار MUI) → آماده برای جستجوی صوتی.

### باقی‌مانده‌ی فاز ۴ (نیاز به تصمیم محصولی)
- **#۱۱ هاب موضوعی (Topic Clusters):** ساخت صفحات هاب برای موضوعات بزرگ — نیاز به تعریف موضوعات و ساختار لینک‌دهی دارد.
- **#۱۲ پیش‌سازی ترند فصلی:** ساخت صفحات مناسبتی چند هفته زودتر — نیاز به تعیین cadence و سیاست انتشار خودکار/دستی دارد.

### batch بعدی ✅ (commit `8f00951`)
- **۱۰ مورد قبلی کامل شد و ثبت شد:** sanitize مشترک HTML و اعمالش در blog/page/product description، OG داینامیک محصول با `next/og`، canonical بلاگ، endpoint ثبت خطای کلاینت + اتصال `app/error.tsx`، تست‌های deterministic برای `auditSeo`، نشانگر low-stock در `PurchasePanel`، و هشدار سلامت سئو در کرون/بِیل.
- **اعتبارسنجی واقعی:** `npm run lint` و `npm test` هر دو بعد از تکمیل تغییرات پاس شدند؛ ۳۷ تست سبز. در حین lint یک مغایرت policy پیدا شد (`fetch` مستقیم در error boundary) که قبل از commit با `axiosRequest` اصلاح شد.
- **یافته‌ی مهم:** چند موردی که ابتدا به‌عنوان gap فرض شده بودند، در کدبیس از قبل بالغ و حاضر بودند؛ بنابراین به‌جای بازنویسی، فقط حلقه‌های ناقصشان وصل شد. مهم‌ترین‌ها: صفحات `404`/`error`، زیرساخت مانیتورینگ خطا، و بهینه‌سازی `next/image` برای LCP.

### صف ۱۰ مورد بعدی (پیشنهاد concrete)
1. **PWA/manifest واقعی:** افزودن `app/manifest.ts` با نام برند «پادیرا»، آیکون‌ها، shortcutها و metadata لازم تا سایت installable شود و share-preview منسجم‌تری بگیرد. ✅
2. **Web Vitals reporting:** ثبت Web Vitals با `useReportWebVitals` و ingest سمت سرور در `/api/client-vitals` تا LCP/CLS/INP صفحات مهم وارد حلقه‌ی پایش سئو شوند. ✅
3. **حذف ریسک `typescript.ignoreBuildErrors`:** در `next.config.ts` خاموش شد و build production با typecheck واقعی پاس شد. ✅
4. **غنی‌سازی JSON-LD بلاگ با `author`/`publisher`:** `BlogPosting` اکنون `author`, `publisher`, `logo`, `mainEntityOfPage` و `ImageObject` دارد. ✅
5. **Breadcrumb JSON-LD برای صفحات دسته/استور:** breadcrumb موجود store به `BreadcrumbList` در JSON-LD اضافه شد. ✅
6. **Build-failure smoke test:** تست guard برای `ignoreBuildErrors=false`، manifest، vitals و sitemap sections اضافه شد. ✅
7. **Sitemap index چندبخشی:** `/sitemap-index.xml` و shardهای `/sitemaps/{section}.xml` با helper مشترک کنار `/sitemap.xml` legacy اضافه شد. ✅
8. **Robots hardening برای query params و bot parity:** قوانین botها هم‌راستا شد و queryهای کم‌ارزش store در robots بلاک شدند. ✅
9. **`ImageObject`/alt enrichment:** Product و Blog JSON-LD تصاویر را به‌صورت `ImageObject` غنی‌تر منتشر می‌کنند. ✅
10. **کیفیت‌سنجی JSON-LD در audit:** اودیت structured data برای Product و Blog حداقل فیلدهای ضروری را می‌سنجد و تست واحد دارد. ✅

### صف ۱۰ مورد جدید (marketplace/API SEO)
1. **کامل‌سازی فید legacy ترب:** `/api/torob/products` اکنون title، عکس‌ها، دسته، مشخصات، گارانتی، رجیستری و lookup با `product_id` دارد. ✅
2. **freshness برای فید ترب:** خروجی‌های GET ترب `Cache-Control: no-store` می‌گیرند تا پنل ترب داده‌ی قدیمی نبیند. ✅
3. **lookup با `page_url`:** فید legacy ترب می‌تواند محصول نمونه را با `page_url`/`url` هم resolve کند. ✅
4. **موجودی عددی در feed:** علاوه بر `availability`، فیلدهای `stock` و `stock_quantity` اضافه شد. ✅
5. **یکسان‌سازی کیفیت تصاویر v3:** بررسی و در صورت نیاز تبدیل mediaId به original image در `/api/torob/v3/products`.
6. **health endpoint فید ترب:** خروجی سبک برای شمارش محصولات فعال، دارای عکس، دارای قیمت، دارای موجودی و نمونه خطاها.
7. **مستندات عملیاتی ترب:** ثبت URLهای صحیح API و متن آماده برای کارشناس ترب.
8. **پایش خطای feed:** لاگ structured برای درخواست‌های ناموفق/خروجی ناقص فید.
9. **اعتبارسنجی schema فید:** تست واحد/guard برای فیلدهای اجباری محصول در خروجی legacy و zarebin.
10. **بازبینی robots برای marketplaceها:** بررسی دسترسی Azkivam/Basalam/Snapp/Digikala feed/media بدون باز کردن APIهای حساس.

### صف ۱۰ مورد عمومی پروژه (بعد از اصلاح تمرکز از ترب)
1. **هدرهای امنیتی تکمیلی:** `Permissions-Policy`، `X-DNS-Prefetch-Control` و `X-Permitted-Cross-Domain-Policies` به هدرهای global اضافه شد، بدون بستن دسترسی media خارجی. ✅
2. **health endpoint عملیاتی:** `/api/health` با پاسخ سبک، dynamic و `Cache-Control: no-store` اضافه شد. ✅
3. **محافظت ingest خطای کلاینت:** endpoint عمومی `/api/client-errors` rate-limit سبک per-client گرفت تا log spam دیتابیس را پر نکند. ✅
4. **محافظت ingest Web Vitals:** endpoint عمومی `/api/client-vitals` rate-limit جداگانه و مناسب حجم metricها گرفت. ✅
5. **اصلاح پاسخ ۲۰۴:** پاسخ‌های reject/fallback در ingestها دیگر JSON body با status 204 نمی‌سازند. ✅
6. **no-store برای telemetry:** پاسخ‌های موفق و ردشده‌ی telemetry cache نمی‌شوند. ✅
7. **تست guard هدرهای امنیتی:** تست deterministic برای حضور هدرهای پایه اضافه شد. ✅
8. **تست guard routeهای عملیاتی:** وجود manifest/vitals/client-errors/health در تست build guard پوشش داده شد. ✅
9. **تست guard ضد spam telemetry:** وجود rate-limit و no-store در ingestهای عمومی با تست فایل‌محور کنترل شد. ✅
10. **اعتبارسنجی کامل و commit:** بعد از typecheck/lint/test/build و fetch/status مین انجام می‌شود.

### صف ۱۰ مورد عمومی پروژه — batch محافظت writeهای عمومی
1. **Guard مشترک write عمومی:** `guardPublicWrite` برای endpointهای عمومی بدون لاگین اضافه شد. ✅
2. **Origin check دفاعی:** درخواست browser با `Origin` خارجی برای writeهای عمومی reject می‌شود. ✅
3. **Rate-limit درخواست کد ورود:** `/api/auth/request-code` سقف per-client گرفت. ✅
4. **Rate-limit تأیید کد ورود:** `/api/auth/verify-code` در برابر brute-force سبک محافظت شد. ✅
5. **Rate-limit logout:** `/api/auth/logout` نیز در guard مشترک قرار گرفت تا spam audit نسازد. ✅
6. **محافظت review token flows:** `/api/reviews/verify` و `/api/reviews/submit` guard مشترک گرفتند. ✅
7. **محافظت محاسبه تخفیف:** `/api/offers/apply` برای جلوگیری از abuse عمومی guard شد. ✅
8. **محافظت محاسبه ارسال:** `/api/transport/quote` برای جلوگیری از spam محاسباتی guard شد. ✅
9. **no-store و hardening auth:** پاسخ‌های auth موفق cache نمی‌شوند و cookie احراز هویت `priority: high` گرفت. ✅
10. **تست guard:** تست واحد guard و تست build guard برای باقی‌ماندن محافظت‌ها اضافه شد. ✅

### صف ۱۰ مورد اتصال ترب — Product API v3 و Webhook
1. **اعتبارسنجی JWT با Host واقعی:** `aud` دیگر ثابت نیست و از Host درخواست گرفته می‌شود. ✅
2. **الزام نسخه توکن:** هدر مستند `C-Torob-Token-Version` باید `1` باشد؛ هدر قدیمی `X-Torob-Token-Version` نیز برای سازگاری پذیرفته می‌شود و مقادیر متناقض رد می‌شوند. ✅
3. **الزام claimهای JWT:** `aud`، `exp` و `nbf` طبق مستند ترب required شدند. ✅
4. **کش public key ترب:** public key فقط یک‌بار import می‌شود. ✅
5. **اعتبارسنجی دقیق body:** درخواست خالی، `page` نامعتبر یا `page` بدون `sort` خطای ۴۰۰ می‌گیرد. ✅
6. **پشتیبانی sort آپدیت:** `date_updated_desc` به‌صورت رسمی و تست‌شده نگه داشته شد. ✅
7. **خروجی محصولات active:** محصولات حذف/غیرفعال از لیست و lookup v3 حذف می‌شوند. ✅
8. **تصاویر original در v3:** تصویرهای v3 از `originalId` مدیا resolve می‌شوند، نه thumb. ✅
9. **Product Webhook client:** ارسال batch حداکثر ۱۰۰تایی به `https://api.torob.com/update/webhook/v1/` با Bearer token اضافه شد. ✅
10. **Guard تست اتصال ترب:** تست‌های build guard برای v3/token/webhook اضافه شد. ✅

### اصلاح مسیر اعلامی ترب
- **URL رسمی و دقیق:** لینک Product API v3 برای ثبت در پنل ترب باید `http://62.3.41.87/torob_api/v3/products` باشد. مسیرهای `/api/torob/v3/products` و `/api/torob/products` فقط alias سازگاری هستند و مسیر HTML یعنی `/torob/products?page=1` جایگزین API نیست. ✅

> سند زنده است؛ با پیشرفت فازها به‌روز می‌شود.
