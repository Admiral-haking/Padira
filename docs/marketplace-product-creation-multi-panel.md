# ایجاد محصول چندپنلی مارکت‌پلیس

این سند قرارداد اجرایی عملیات ایجاد محصول و واریانت در دیجی‌کالا و باسلام را ثبت می‌کند.

## مدل وضعیت

عملیات والد از `accepted` به `queued` و سپس `running` می‌رود و در پایان یکی از وضعیت‌های `succeeded`، `partial`، `pending_reconciliation`، `failed`، `cancelled` یا `blocked` را می‌گیرد. هر child مقصد همین وضعیت را مستقل نگه می‌دارد.

`succeeded` فقط زمانی مجاز است که شناسهٔ مقصد و read-back معتبر وجود داشته باشد. HTTP 2xx یا enqueue به‌تنهایی موفقیت کسب‌وکاری نیست. timeout، پاسخ پذیرفته‌شده بدون read-back و mismatch در وضعیت `pending_reconciliation` باقی می‌مانند.

## مالکیت lane و هم‌زمانی

- `digikala-transfer-chunk` و `marketplace-product-create` در lane دیجی‌کالا هستند.
- `marketplace-product-create-basalaam` در lane مستقل باسلام است.
- ظرفیت هر lane مستقل است و با `WORKER_DIGIKALA_CONCURRENCY` و `WORKER_BASALAAM_CONCURRENCY` کنترل می‌شود.
- درخواست‌های یک vendor با `withVendorLimit(platform, vendorId)` سریالی و rate-limited هستند؛ vendorهای مستقل می‌توانند موازی اجرا شوند.
- enqueue از control API worker را بلافاصله wake می‌کند؛ poll idle منبع تأخیر شروع نیست.

## idempotency و retry

fingerprint والد شامل محصول منبع، payload و مقصدهای مرتب‌شده است. child با fingerprint، platform، vendor و category کلید dedupe مستقل دارد. retry دستی فقط برای childهای `failed`، `partial` و `pending_reconciliation` پذیرفته می‌شود و یک retry key پایدار وابسته به job قبلی دارد؛ درخواست تکراری همان job retry را برمی‌گرداند.

429، timeout، 408 و خطاهای upstream موقت retry محدود دارند. خطاهای validation، authentication، authorization، duplicate و mapping بدون اصلاح ورودی retry خودکار نمی‌شوند.

## request evidence

برای هر تلاش، فقط evidence خلاصه و redacted نگه‌داری می‌شود: request ID، platform، vendor، attempt، زمان شروع/پایان، مدت، HTTP status، provider status، classification، read-back و خلاصهٔ محدود request/response. authorization، cookie، token، secret، API key و bodyهای بزرگ حذف یا truncate می‌شوند.

## رابط کاربری

رابط صفحهٔ `/admin/marketplace-product-creation` مقصدها را جداگانه نشان می‌دهد و عملیات چندپنلی را با polling یک‌ثانیه‌ای پایش می‌کند. operation ID، job ID، attempts، progress، وضعیت read-back و response summary قابل مشاهده‌اند. status فقط با رنگ منتقل نمی‌شود و retry انتخابی، RTL، mobile overflow و target حداقل ۴۴ پیکسل رعایت می‌شوند.

## rollback و محدودیت‌ها

این تغییرات migration یا حذف محصول مقصد ندارند. rollback نرم‌افزار با revert commitهای این فاز انجام می‌شود؛ jobهای در حال اجرا نباید با حذف داده متوقف شوند. اجرای واقعی در پنل‌های production، benchmark بیرونی، restart worker و deployment نیازمند تأیید جداگانه است.

اسکریپت benchmark موجود فقط fixture محلی اجرا می‌کند و هیچ request خارجی یا mutation تولیدی ندارد؛ اعداد آن latency واقعی دیجی‌کالا یا باسلام نیستند.
