# Codex MCP gateway

این پروژه یک gateway محدود برای دستیار ساخت محصول دارد. gateway فقط با HMAC
فعال می‌شود و در محیط production به‌صورت پیش‌فرض خاموش است.

## اجرای امن

متغیرهای زیر فقط در secret manager یا env سرویس قرار می‌گیرند و نباید در Git
یا bundle مرورگر باشند:

- `CODEX_MCP_ENABLED=true` برای فعال‌سازی endpoint داخلی MCP
- `CODEX_MCP_CLIENT_KEYS_JSON={"codex-prod":"<random-secret-32+>"}`
- `CODEX_MCP_BEARER_TOKEN=<separate random token, at least 32 characters>` برای اتصال Codex CLI
- `CODEX_MCP_MAX_SKEW_SECONDS=300`
- `AI_PROVIDER=auto` برای ترتیب DeepSeek سپس Codex
- `AI_PROVIDER_FALLBACK=codex` در صورت انتخاب صریح DeepSeek
- `AI_CODEX_GATEWAY_URL=http://127.0.0.1:3010/v1/ai`
- `AI_CODEX_GATEWAY_API_KEY=<same dedicated gateway key configured for the worker>`

روی worker نیز Codex فقط با کاربر سرویس جدا، `CODEX_HOME` جدا و sandbox
خواندنی فعال می‌شود:

- `CODEX_ENABLED=true`
- `CODEX_API_KEY=<dedicated random key, at least 24 characters>`
- `CODEX_MCP_URL=https://internal-padira.example/api/mcp/codex`
- `CODEX_MCP_BEARER_TOKEN=<same bearer token configured for the gateway>`
- `CODEX_HOME=/var/lib/commerce-codex`
- `CODEX_WORKDIR=/var/empty/commerce-codex`
- `CODEX_BIN=/usr/local/bin/codex` یا مسیر binary کنترل‌شده

قبل از فعال‌سازی credentialدار، یک probe خواندنی و health/readiness اجرا شود.
تا آن زمان وضعیت provider `NOT VERIFIED` است.

## مرز mutation

ابزارهای catalog، capability، propose، validate، preview و operation.get
خواندنی هستند. `product_creation.submit` و reconcile فقط با approval یک‌بارمصرف
که از API ادمین صادر شده اجرا می‌شوند. approval به draft، action و مقصدهای دقیق
متصل است، پس تغییر مقصد بعد از تأیید معتبر نیست. نتیجهٔ کسب‌وکاری فقط با
read-back معتبر موفق محسوب می‌شود.

ابزارهای انتقال فقط با مبدأ، مقصد و واریانت‌های صریح کار می‌کنند و همان operation
استاندارد انتقال دیجی‌کالا را وارد صف durable می‌کنند؛ پاسخ queued/accepted هرگز
تأیید نهایی نیست و باید read-back/reconciliation به `verified` برسد.

هیچ ابزار MCP دسترسی عمومی به shell، Mongo query خام، HTTP arbitrary یا secrets
ندارد. مقدار پاسخ provider و شناسه‌های حساس باید redacted بمانند.
