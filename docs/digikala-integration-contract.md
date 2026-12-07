# قرارداد یکپارچهٔ اتصال دیجی‌کالا

این سند مرجع اجرایی اتصال‌های دیجی‌کالا در سایت است. مرجع قرارداد خارجی، Service Hub و Swagger فعلی است؛ snapshotهای داخلی فقط برای مقایسه و ردیابی تغییرات استفاده می‌شوند.

## مرزهای درخواست

- همهٔ seller Open API readها از `dgkOpenApiRequest` عبور می‌کنند.
- `dgkAuthedGet` برای URLهای `seller.digikala.com/open-api/v1` به همان boundary هدایت می‌شود.
- API عمومی محصول دیجی‌کالا (`api.digikala.com`) seller Open API محسوب نمی‌شود و از این limiter استفاده نمی‌کند.
- token، Authorization، cookie و credential در log یا fixture ذخیره نمی‌شوند.

## rate-limit و retry

- `Retry-After` و سپس `data.rate_limit`/`rate_limit` مبنای توقف هستند.
- cache، coalescing و صف per-vendor برای readها فعال است.
- 429، timeout و خطاهای موقت upstream retry محدود دارند.
- 400، 401، 403، 422 و mapping خطادار retry خودکار ندارند.
- HTTP 2xx بدون target identity و read-back معتبر، موفقیت کسب‌وکاری نیست.

## mutation و read-back

قیمت، موجودی، activation، تصویر، محصول و سفارش عملیات مستقل هستند. هر mutation باید status، request ID، response redacted، expected و observed را نگه دارد. timeout یا mismatch به `pending_reconciliation` می‌رود و overwrite کور انجام نمی‌شود.

## Batch API

Batch فقط برای endpointهای رسمی تأییدشده استفاده می‌شود. حداکثر ۵۰ آیتم و یک Batch فعال برای هر نوع رعایت می‌شود. ایجاد محصول یا ایجاد واریانت بدون تأیید قرارداد رسمی به Batch تبدیل نمی‌شود.

## Sandbox

تست قراردادی با `DIGIKALA_SANDBOX_URL` اجرا می‌شود. این متغیر باید به localhost sandbox اشاره کند؛ hostهای تولیدی رد می‌شوند. نبود sandbox به‌عنوان `blocked` گزارش می‌شود، نه موفقیت.

## وضعیت endpointها

رجیستری اجرایی در `src/services/digikala/endpoint-registry.ts` قرار دارد و وضعیت هر مسیر را به‌صورت `verified`، `sandbox-only` یا `not-verified` نگه می‌دارد.
