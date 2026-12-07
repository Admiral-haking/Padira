# اتصال موتور سئو به Google Search Console

موتور سئو (`seoEngine.ts`) حالا می‌تواند از داده‌ی واقعی Google Search Console
تغذیه شود: صفحاتی که گوگل **ایندکس نکرده** (`crawled_not_indexed`) یا
**impression دارند ولی کلیک نمی‌گیرند** را در اولویت ترمیم می‌گذارد، و کوئری‌های
واقعیِ هر صفحه را به LLM می‌دهد تا title/description را بر اساس تقاضای واقعی بازنویسی کند.

بدون credential، همه چیز بی‌خطر no-op است (موتور مثل قبل با heuristic داخلی کار می‌کند).

## راه‌اندازی (یک‌بار)

1. در **Google Cloud Console** یک پروژه بساز و این دو API را فعال کن:
   **Search Console API** و **Indexing API**.
2. یک **Service Account** بساز و یک کلید **JSON** برایش دانلود کن.
3. در **Google Search Console** → Settings → Users and permissions، ایمیلِ سرویس‌اکانت
   (`...@...iam.gserviceaccount.com`) را اضافه کن. برای استفاده از Indexing API
   (درخواست مستقیم crawl) نقش باید **Owner** باشد؛ صرفاً برای خواندن داده، Full کافی است.
4. credential را در `SiteConfig.values` ذخیره کن (همان secret-store موجود):
   - `gscServiceAccount` = کل محتوای فایل JSON (به‌صورت رشته)
   - `gscSiteUrl` = property شما در GSC، مثلاً `http://62.3.41.87/`
     یا برای دامنهٔ اختصاصی پادیرا: `sc-domain:your-padira-domain.example`

   جایگزین برای محیط: env `GSC_SERVICE_ACCOUNT_JSON` و `GSC_SITE_URL`.

5. اگر سرور به Google APIs دسترسی مستقیم ندارد، Xray/V2Ray را روی سرور به‌صورت
   local listener اجرا کن و مقدار زیر را در پنل تنظیمات سایت یا env بگذار:
   - `googleApiProxyUrl` یا `GOOGLE_API_PROXY_URL`
   - نمونه‌ی قابل اجرا: `socks5://127.0.0.1:10808` یا `http://127.0.0.1:8080`

   نکته: لینک‌های share مثل `vless://`، `vmess://` و `trojan://` مستقیماً توسط
   Node.js اجرا نمی‌شوند؛ باید توسط Xray به یکی از proxyهای بالا تبدیل شوند.

## اجرا

حلقه‌ی کرونِ موجود (`/api/sync/seo/run`، با `SYNC_API_KEY`) خودکار:

- **هر تیک**: `syncSearchConsole()` performance صفحات را از بازه پیش‌فرض ۹۰ روزه
  می‌کشد (ارزان).
- **با `?inspect=1`** (مثلاً روزانه): index state صفحاتِ مشکوک را با URL Inspection
  بررسی می‌کند (این API سهمیه‌ی محدودی دارد، پس bounded به ۲۵).
- سپس `runSeoBatch()` با همان داده، ضعیف‌ترین/ایندکس‌نشده‌ترین صفحات را ترمیم می‌کند.

همه‌ی تغییرات مثل قبل reversible هستند (در `SeoTask` با before/after ثبت می‌شوند).

## قابلیت‌های Google که استفاده می‌شوند

- **Search Analytics API** — performance واقعی هر صفحه (clicks/impressions/position/queries).
- **URL Inspection API** — وضعیت ایندکس واقعی هر صفحه (با `?inspect=1`، سهمیه‌ی محدود).
- **Indexing API** — بعد از ترمیمِ یک صفحه‌ی ایندکس‌نشده، خودکار از گوگل درخواست
  recrawl می‌کند (سهمیه ~۲۰۰ URL/روز). این مستقیم‌ترین اهرم علیه backlogِ
  «crawled - currently not indexed» است.
- **Sitemap submit/list API** — با `?sitemap=1` در کرون، sitemap را خودکار به گوگل
  submit و سلامت آن (خطا/هشدار) را پایش می‌کند.
- **شکار فرصت رتبه** — کوئری‌هایی که در position ۵ تا ۱۵ هستند (لبه‌ی صفحه ۱) را
  شناسایی و صفحاتشان را با همان کوئری تقویت می‌کند؛ ارزان‌ترین برد بزرگ.

## زمان‌بندی پیشنهادی کرون

- پیش‌فرض worker داخلی: هر ۱۵ دقیقه `GET /api/sync/seo/run?trends=1`
  (sync performance + ترمیم batch).
- پیش‌فرض worker داخلی: روزانه
  `GET /api/sync/seo/run?inspect=1&sitemap=1&suggest=1&landing=1` (وضعیت ایندکس،
  submit sitemap، پیشنهاد بازنویسی محتوا).

قابل تنظیم با env:
- `SEO_CRON_ENABLED=false` برای خاموش کردن زمان‌بند داخلی.
- `SEO_WORKER_INTERVAL_MS` برای فاصله اجرای سبک.
- `SEO_DAILY_INTERVAL_MS` برای فاصله اجرای سنگین.
- `SEO_CRON_BATCH_SIZE`، `SEO_CRON_SUGGEST_BATCH_SIZE` و `SEO_CRON_INSPECT_LIMIT`
  یا فیلدهای متناظر در تنظیمات سایت برای کنترل اندازه batchها.

## داشبورد

داده‌ی واقعی گوگل (کلیک، نمایش، ایندکس‌شده/نشده، فرصت‌های رتبه) در پنل ادمین
سئو زیر کارت‌های موجود نمایش داده می‌شود.
