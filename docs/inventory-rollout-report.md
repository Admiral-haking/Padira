# گزارش ممیزی و اصلاح موجودی

تاریخ: 2026-09-30
دامنه: `padira-site`, `saraye-hamid-site`, `sync-worker`
وضعیت: آمادهٔ بازبینی؛ دیپلوی انجام نشده است.

## فازها

| فاز | نتیجه فعلی | شواهد محلی |
| --- | --- | --- |
| 0 تا 2، نقشه و فرمول موجودی | انجام شد | فرمول مشترک `inventory-state` و تست چندحسابی |
| 3 تا 5، رزرو، کاهش لحظه‌ای و مغایرت | انجام شد | تست چرخه رزرو، outbox، classification و worked example |
| 6، tokenهای وضعیت | انجام شد | palette/tokenهای MUI و تست‌های state UI |
| 7، انتشار تخفیف | انجام شد | retry، read-back، وضعیت هر حساب/واریانت و audit |
| 8، audit و برگشت | انجام شد | audit movement، revert تکی و bulk؛ audit عامل ادمین نیز ثبت می‌شود |
| 9 تا 10، پادیرا و UI | انجام شد | scope مستقل، seller-code guard و inventory-comparison UI |
| 11، migration و rollback | آماده | `scripts/inventory-base-migrate.mts` با dry-run، backup و rollback guard |
| 12، سخت‌سازی | تست شد | full suite، build production و smoke runtime هر دو سایت |
| 13، تحویل | این سند | موارد نیازمند محیط واقعی پایین‌تر آمده است |

## شواهد تست

- پادیرا: `838 passed`, `16 skipped` در full suite.
- پادیرا: `813 passed`, `16 skipped` در full suite.
- worker: build موفق، `67 passed`.
- build production هر دو سایت موفق.
- smoke محلی هر دو سایت: root با `HTTP 200` و مسیر admin بدون ورود با `307` به `/auth`.

## تصمیم‌های مهم

- WMS حذف نشده؛ feature flag و اتصال worker عمداً غیرفعال/قطع است.
- موجودی قابل فروش از موجودی پایه و رزروهای مرتب‌شده محاسبه می‌شود.
- ردیف‌های مغایرت بعد از sync موفق تا refresh دستی باقی می‌مانند.
- پاسخ موفق marketplace بدون read-back معتبر، موفقیت قطعی محسوب نمی‌شود.
- تغییر موجود در `scripts/deploy-production.sh` متعلق به کاربر است و دست‌نخورده باقی مانده.

## مواردی که بدون production قابل اثبات نیستند

1. read-back واقعی رکورد SKU `83691600` و تأیید اینکه موجودی نمایش‌داده‌شده صفر است.
2. پاسخ واقعی APIهای Digikala، Snapp و Basalam و وضعیت rate limit آن‌ها.
3. migration روی MongoDB واقعی و نتیجه rollback آن.
4. قرارداد امضای webhook دیجی‌کالا؛ در checkout secret/قرارداد رسمی موجود نیست و حدس‌محور تغییر داده نشده است.
5. چرخش secretها، indexهای production و وضعیت PM2/cron.

## Rollback

- rollback کد: revert commitهای مرحله‌ای؛ فایل deploy کاربر revert نمی‌شود.
- rollback داده: اجرای migration با `--rollback --migration-id=...` و بررسی conflict guard.
- rollback marketplace: endpointهای revert تکی و bulk با `operationVersion` idempotent.
