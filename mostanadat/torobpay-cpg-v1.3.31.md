# مستند فنی ترب‌پی CPG — نسخه ۱.۳.۳۱

این سند خلاصهٔ قرارداد اجرایی `TorobPay CPG Doc v1.3.31` است و برای تطبیق پیاده‌سازی ترب‌پی در این پروژه نگهداری می‌شود. منبع اصلی PDF در محیط توسعه بررسی شده است؛ هیچ credential یا مقدار محرمانه‌ای در این سند قرار نمی‌گیرد.

## قرارداد عمومی

- پایهٔ سرویس: `https://cpg.torobpay.com/`
- پاسخ موفق: `{ "successful": true, "response": ... }`
- پاسخ ناموفق: `{ "successful": false, "error": { "code", "message", "user_message", "data" } }`
- واحد تمام مبلغ‌های API: ریال؛ مقادیر داخلی فروشگاه تومان هستند و فقط در مرز adapter با ضریب ۱۰ تبدیل می‌شوند.
- توکن OAuth یک ساعت اعتبار دارد و در runtime حداکثر ۵۵ دقیقه cache می‌شود.

## جریان پرداخت

### ۱. دریافت توکن OAuth

`POST /api/online/v1/oauth/token`

- هدر `Authorization: Basic base64(client_id:client_secret)`
- بدنهٔ JSON شامل `username` و `password`
- پاسخ plain JSON شامل `access_token`

### ۲. بررسی صلاحیت

`GET /api/online/offer/v1/eligible?amount=<rial>`

حداقل مبلغ ۲۰۰٬۰۰۰ ریال و حداکثر مبلغ ۱٬۰۰۰٬۰۰۰٬۰۰۰ ریال است. پاسخ `eligible=false` باید قبل از نمایش گزینهٔ ترب‌پی باعث مخفی‌شدن درگاه شود. متن نمایش از فیلد `title_message` خوانده می‌شود.

### ۳. ساخت سفارش پرداخت

`POST /api/online/payment/v1/token`

فیلدهای اجباری:

`amount`, `paymentMethodTypeDto=ONLINE_CREDIT`, `returnURL`, `transactionId`, `cartList`, `address`, `postalCode`, `customer_full_name`, `city`, `province`, `registration_phone_number`

در `cartList` فقط یک سبد مجاز است. هر قلم باید `id`, `name`, `count`, `amount`, `category` داشته باشد و `commissionType` در قرارداد فعلی عدد `0` است. پاسخ شامل `paymentToken` و `paymentPageUrl` است.

بازگشت به `returnURL` با `POST application/x-www-form-urlencoded` انجام می‌شود و شامل `transactionId`, `state` (`OK` یا `FAILED`) و `amount` ریالی است. مبلغ callback قبل از verify با مبلغ سفارش مقایسه می‌شود.

### ۴. verify و settle

- `POST /api/online/payment/v1/verify` با `{ paymentToken }`
- `POST /api/online/payment/v1/settle` با `{ paymentToken }`

verify سفارش را برای settle آماده می‌کند و settle باید در چرخهٔ عملیاتی فروشگاه پیگیری شود. پاسخ HTTP 200 بدون envelope موفق معتبر، موفقیت تلقی نمی‌شود.

### ۵. وضعیت و عملیات اصلاحی

- `GET /api/online/payment/v1/status?paymentToken=...`
- `POST /api/online/payment/v1/revert` برای مرحلهٔ اولیه، پیش از تأیید
- `POST /api/online/payment/v1/cancel` برای وضعیت‌های قابل لغو و بازپرداخت
- `POST /api/online/payment/v1/update` فقط برای سفارش فعال با مبلغ کمتر و بدون کد تخفیف

وضعیت API به این شکل تفسیر می‌شود:

| وضعیت ترب‌پی | مفهوم عملیاتی |
| --- | --- |
| `PENDING` | `NEW`, `IPG`, `W_FOR_VERIFY` |
| `VERIFY` | `W_FOR_SETTLE` |
| `SETTLE` | `ONGOING`, `PAID`, `UPDATED` |
| `REVERT` | `FAILED`, `CANCELED` |

## تطبیق با کد این پروژه

| موضوع | وضعیت پیاده‌سازی |
| --- | --- |
| تبدیل تومان به ریال | در resolver پرداخت انجام می‌شود |
| `commissionType` | عدد `0` ارسال می‌شود |
| فیلدهای آدرس و مشتری | از `invoice.addressSnapshot` ساخته و در token ارسال می‌شوند |
| eligibility | قبل از نمایش درگاه در checkout بررسی و cache کوتاه‌مدت می‌شود؛ سمت سرور نیز دوباره بررسی می‌کند |
| callback amount | به صفحهٔ verify منتقل و با مبلغ سفارش تطبیق داده می‌شود |
| status/revert/cancel/update | متدهای typed در `torobAdapter` پیاده‌سازی شده‌اند |
| secretها | فقط از env/runtime خوانده می‌شوند و در این سند یا UI ثبت نمی‌شوند |

## خطا و ایمنی

- `400`های اعتبارسنجی، مبلغ خارج از بازه، فیلد اجباری ناقص و وضعیت نامعتبر retry خودکار ندارند.
- خطاهای provider نباید حاوی token، password، secret یا authorization در لاگ باشند.
- لغو یا برگشت باید با وضعیت provider و `paymentToken` معتبر انجام شود؛ صرفاً canceled شدن invoice به معنی برگشت وجه نیست.
- تست live و mutation تولیدی در این تغییر انجام نشده و برای آن credential معتبر، محیط کنترل‌شده و read-back لازم است.

## فایل‌های مرتبط

- `src/services/payments/torobAdapter.ts`
- `src/services/payments/torob-eligibility.ts`
- `src/services/payments/payment-resolvers.ts`
- `src/services/payments/paymentService.ts`
- `src/app/api/payments/torob/callback/route.ts`
- `src/app/(public)/payments/verify/page.tsx`
