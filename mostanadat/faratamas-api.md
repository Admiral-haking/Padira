# اتصال فراتماس و مرکز تماس

قرارداد فراتماس از Swagger رسمی `https://api.faratamas.com/developer/swagger/public/swagger.json` خوانده می‌شود. این provider فقط قابلیت‌هایی را ارائه می‌کند که در Swagger وجود دارند؛ مرکز تماس کامل، SIP/WebRTC و کنترل‌هایی مثل hold، mute، transfer، DTMF، صف و IVR از مسیر Asterisk/PJSIP/Nexfon می‌آیند.

## تنظیمات سرور

کلید API و رمز امضای وب‌هوک فقط در secret store یا env runtime سرور قرار می‌گیرند و نباید در Git، فرانت‌اند، لاگ یا پاسخ API نمایش داده شوند:

```env
FARATAMAS_ENABLED=true
FARATAMAS_API_BASE_URL=https://api.faratamas.com/developer/v1
FARATAMAS_API_KEY=<server-secret>
FARATAMAS_WEBHOOK_SECRET=<server-secret>
FARATAMAS_REQUEST_TIMEOUT_MS=10000

VOICE_GATEWAY_ENABLED=true
VOICE_GATEWAY_URL=https://voice-gateway.example.internal
VOICE_GATEWAY_SITE_KEY=padira
VOICE_GATEWAY_SHARED_SECRET=<server-secret>
VOICE_GATEWAY_CALLBACK_SECRET=<server-secret>
```

مبدأ API باید HTTPS باشد. مقدار پیش‌فرض بر اساس مستند توسعه‌دهنده فراتماس است و هدر درخواست `X-Api-Key` خواهد بود.

## مسیرهای سایت

- `GET /api/admin/faratamas/calls`: گزارش تماس‌ها؛ نیازمند مجوز `integrations:admin` و شماره‌ها در پاسخ ماسک می‌شوند.
- `GET /api/admin/faratamas/live-calls`: تماس‌های زنده.
- `GET /api/admin/faratamas/extensions`: داخلی‌ها و آمار داخلی‌ها.
- `GET /api/admin/faratamas/recordings/{linkedId}`: پروکسی امن ضبط؛ پاسخ ۲۰۴ یعنی ضبطی وجود ندارد.
- `POST /api/faratamas/webhook`: دریافت رویداد `call.ended`.

وب‌هوک باید در پنل فراتماس روی این آدرس تنظیم شود:

```text
https://<site-domain>/api/faratamas/webhook
```

وب‌هوک با HMAC-SHA256 روی raw body و هدر `X-Faratamas-Signature` بررسی می‌شود. هدر `X-Faratamas-Event` باید `call.ended` باشد. payload قبل از ذخیره نرمال می‌شود و raw payload ذخیره نمی‌گردد.

## داده و حریم خصوصی

تماس‌ها در collection `faratamas_calls` ذخیره می‌شوند؛ `providerCallId` یکتا است و دریافت دوبارهٔ وب‌هوک idempotent است. شمارهٔ کامل فقط در storage سرور باقی می‌ماند و در UI و response گزارش به‌شکل ماسک‌شده نمایش داده می‌شود. فایل ضبط با `Cache-Control: private, no-store` ارائه می‌شود.

## مجوزهای فراتماس

کلید API باید حداقل scopeهای لازم برای گزارش تماس، ضبط، داخلی‌ها و تماس زنده را داشته باشد: `calls:read`, `recordings:read`, `extensions:read`, `live-calls:read`. اگر کلید تنظیم نشده باشد، صفحه وضعیت «نیازمند تنظیم env» را نشان می‌دهد و تست بیرونی `NOT VERIFIED` است.

## تست امن

1. ابتدا با کلید آزمایشی یا محدود به read-only، status صفحه را بررسی کنید.
2. یک درخواست گزارش با بازه کوچک بفرستید و وجود داده را در صفحه بررسی کنید.
3. یک وب‌هوک `call.ended` با secret آزمون بفرستید و پاسخ ۲۰۰ و رکورد یکتا را بررسی کنید.
4. ضبط موجود و نبود ضبط را با پاسخ‌های ۲۰۰ و ۲۰۴ تست کنید.

در تست امن، هیچ mutation یا تماس واقعی اجرا نمی‌شود؛ تماس خروجی فقط از مسیر Voice Gateway و بعد از readiness و canary کنترل‌شده مجاز است.

## مسیر امن Voice Gateway

- `GET /api/admin/voice/status`: readiness و capabilityهای provider بدون نمایش secret.
- `GET /api/admin/voice/agents`: داخلی‌های رمزنگاری‌شده در gateway.
- `GET /api/admin/voice/calls`, `GET /api/admin/voice/calls/live`: وضعیت ذخیره‌شده و تماس‌های زنده.
- `POST /api/admin/voice/calls`: تماس خروجی با شمارهٔ normalize‌شده، idempotency و ضبط اجباری.
- `POST /api/admin/voice/calls/{id}/cancel`, `.../actions`, `.../reconcile`: لغو، actionهای پشتیبانی‌شده و reconcile.
- `GET /api/admin/voice/calls/{id}/recording`: پراکسی امن باینری ضبط فراتماس یا URL کوتاه‌عمر امضاشده برای نقش مجاز؛ `۲۰۴` یعنی فایل هنوز وجود ندارد.
- `POST /api/voice/callback`: callback HMAC با `eventId` یکتا؛ raw body، شماره و secret ذخیره نمی‌شوند.

پاسخ `healthz=200` به‌تنهایی به معنی آماده‌بودن تماس نیست. فعال‌سازی تماس نیازمند `readyz=200`، provider identity معتبر، callback و read-back است. timeout به `pending_reconciliation` می‌رود و originate دوم خودکار انجام نمی‌شود.

### قرارداد رسمی فراتماس

در gateway این مسیرها server-side استفاده می‌شوند:

- `POST /developer/v1/voice-calls`
- `GET /developer/v1/voice-calls` و `GET /developer/v1/voice-calls/{id}`
- `POST /developer/v1/voice-calls/{id}/cancel`
- `GET /developer/v1/live-calls`
- `GET /developer/v1/calls/{linkedId}/recording` با ۲۰۰ یا ۲۰۴
- `GET /developer/v1/extensions` و `/extensions/stats`
- مسیرهای `voice-messages` طبق Swagger

ساخت پیام صوتی فقط با `multipart/form-data` و فیلدهای `Name`، `Description` و `File` انجام می‌شود؛ gateway بدنهٔ JSON را برای این مسیر به provider ارسال نمی‌کند. پاسخ ۴۲۹ همراه `Retry-After` به caller منتقل می‌شود.

فراتماس در Swagger فعلی endpoint رسمی برای hold، mute، transfer، DTMF، IVR، queue یا WebRTC ندارد؛ دکمه‌های این قابلیت‌ها برای تماس فراتماس نمایش داده نمی‌شوند.
