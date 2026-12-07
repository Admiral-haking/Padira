# Tapsi Shop Vendor Webhook v0.3 در پادیرا

این سند قرارداد نسخهٔ ۰.۳ تپسی‌شاپ را به ساختار داخلی پادیرا نگاشت می‌کند. توکن‌ها و اطلاعات پذیرنده در این فایل قرار نمی‌گیرند.

## تنظیمات runtime

در secret store سرور پادیرا، فقط این متغیرها تنظیم شوند:

```env
TAPSISHOP_BASE_URL=https://vendorgw.tapsi.shop/Web/Hub/vendors/v1
TAPSISHOP_VENDOR_TOKEN=<server-secret>
TAPSISHOP_WEBHOOK_TOKEN=<server-secret-or-separate-token>
TAPSISHOP_CLIENT_NAME=Commerce/1.0
TAPSISHOP_CLIENT_VERSION=1.0.0
```

وب‌هوک سفارش در پنل تپسی‌شاپ:

```text
http://62.3.41.87/api/tapsishop/webhook
```

هدر اعتبارسنجی:

```text
Tapsi-Shop-Hub-Authorization: <token selected in Tapsi Shop vendor panel>
```

## مسیرهای داخلی

| قابلیت | مسیر | سطح دسترسی |
|---|---|---|
| سلامت و اطلاعات فروشگاه | `GET /api/tapsishop/health` | `orders:read` |
| فهرست محصولات | `GET /api/tapsishop/products?page=1&pageSize=50` | `products:read` |
| تغییر قیمت و موجودی | `PUT /api/tapsishop/products` | `products:write` + `X-Idempotency-Key` + `confirm: true` |
| فهرست سفارش‌ها | `POST /api/tapsishop/orders` | `orders:read` |
| جزئیات سفارش | `GET /api/tapsishop/orders/:orderId` | `orders:read` |
| اطلاعات پیک | `GET /api/tapsishop/courier/:pickupCode` | `orders:read` |
| تأیید یا رد پیک | `PUT /api/tapsishop/courier/review` | `orders:write` |
| دریافت وب‌هوک | `POST /api/tapsishop/webhook` | توکن تپسی‌شاپ |

## قواعد ایمنی

- وب‌هوک قبل از parse و journal با توکن ثابت‌زمان اعتبارسنجی می‌شود.
- رخداد تکراری با `requestId`/`orderItemId`/`orderId` و کلید یکتا journal تکراری نمی‌شود.
- شماره موبایل، کد ملی، نام و آدرس مشتری در outbox عمومی ذخیره نمی‌شوند.
- پاسخ HTTP 200 برای تغییر قیمت/موجودی به‌تنهایی موفقیت نیست؛ هر ردیف با قیمت اصلی، قیمت نهایی و موجودی read-back می‌شود.
- ردیف ردشده، ناقص یا مغایر به‌ترتیب `failed`، `pending_reconciliation` یا `readback_mismatch` گزارش می‌شود.
- عملیات PUT خودکار retry نمی‌شود تا تغییر تکراری ایجاد نشود.
- توکن در UI، bundle، لاگ، تست یا Git قرار نمی‌گیرد.
