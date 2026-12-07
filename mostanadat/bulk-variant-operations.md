# قرارداد ویرایش گروهی تنوع محصولات

این سند قرارداد مشترک پنل `padira-site` و `saraye-hamid-site` است. هر دو پنل باید همین رفتار را داشته باشند؛ «پادیرا» یک scope مستقل است، نه یک برچسب نمایشی.

## ترتیب جریان

1. **انتخاب**: شناسه‌ی پایدار `variantId` نگهداری می‌شود. انتخاب صفحه، بازه با Shift، انتخاب همه‌ی نتایج فیلترشده و انتخاب همه‌ی نتایج فقط با شمارش و تأیید صریح انجام می‌شود.
2. **عملیات**: مقصد دقیق (`site`, `dgk`, `snp`, `bsl`)، فیلد و نوع تغییر مشخص می‌شود. نبودن مقصد یعنی «بدون تغییر»، نه «همه».
3. **پیش‌نمایش**: `POST /api/admin/catalog/variants/bulk/preview` همان payload اعمال را اعتبارسنجی می‌کند و برای هر ردیف `before`, `after`, `status`, `reason` برمی‌گرداند. هیچ write یا درخواست مارکت‌پلیس در این مرحله مجاز نیست.
4. **تأیید**: کاربر تعداد آماده، ردشده و مقصدها را می‌بیند و برای عملیات پرخطر تأیید دوم می‌دهد.
5. **اعمال**: job با snapshot نسخه‌ی قبل ساخته می‌شود؛ هر واریانت مستقل پردازش می‌شود و شکست یک ردیف بقیه را متوقف نمی‌کند.
6. **گزارش**: نتیجه‌ی هر ردیف و هر اتصال (`succeeded`, `skipped`, `failed`, `pending_confirmation`) ذخیره و در پنل قابل مشاهده است.
7. **بازگشت**: تا زمانی که job قابل بازگشت است، snapshot قبلی برای همان ردیف‌ها قابل restore است؛ بازگشت نیز job جدا با audit کامل است.

## مدل state پیشنهادی

```ts
type BulkSelection = {
  mode: 'explicit' | 'filtered' | 'all';
  ids: string[];
  excludedIds: string[];
  filter?: Record<string, string | number | boolean | string[]>;
  snapshotAt: string;
};

type BulkJob = {
  id: string;
  scope: { siteKey: string; marketplace?: 'dgk' | 'snp' | 'bsl'; groupId?: string };
  selection: BulkSelection;
  action: Record<string, unknown>;
  state: 'preview' | 'queued' | 'running' | 'completed' | 'partial' | 'failed' | 'undone';
  totals: { total: number; succeeded: number; skipped: number; failed: number };
  expiresAt?: string;
};
```

صف باید chunkهای کوچک و idempotent داشته باشد. هر chunk با `variantId` کار می‌کند، نه index. قبل از write، `updatedAt`/نسخه‌ی snapshot مقایسه می‌شود؛ تغییر هم‌زمان با وضعیت `stale_conflict` رد می‌شود و overwrite خاموش ممنوع است.

## قواعد عددی

- قیمت و تخفیف بر حسب تومان در UI و عدد صحیح در storage/marketplace ارسال می‌شوند.
- `set`: `next = value`.
- `increase`: `next = round(current * (1 + percent / 100))`.
- `decrease`: `next = round(current * (1 - percent / 100))`.
- در تخفیف درصدی، مبلغ تخفیف با `ceil` به مضرب `roundTo` گرد می‌شود؛ مقدار پیش‌فرض `roundTo` برابر ۱٬۰۰۰ تومان است. برای قرارداد مقصدها به `docs/discount-system-contract.md` مراجعه کنید.
- قیمت، تخفیف و موجودی منفی رد می‌شوند؛ تخفیف باید کمتر از قیمت پایه باشد.
- موجودی مارکت‌پلیس هرگز از ledger همان scope حدس زده نمی‌شود؛ مقدار قابل‌فروش و رزروهای معتبر طبق قرارداد sync محاسبه می‌شوند.

## استقلال مارکت‌پلیس

ویرایش `site` فقط ledger و قیمت سایت را تغییر می‌دهد. ویرایش `dgk`, `snp`, یا `bsl` فقط mappingهای همان مقصد و فروشنده را تغییر می‌دهد. چند غرفه مجاز است و هر mapping یک نتیجه‌ی مستقل دارد. نبود seller code، mapping تکراری و مقصد قطع‌شده باید `skipped` یا `failed` با علت فارسی و شناسه‌ی فنی ثبت شود.

## گزارش و audit

هر job باید actor، زمان، site، مقصد، فیلتر/شناسه‌ها، before/after، دلیل تغییر، request id، وضعیت هر اتصال و خطای خام را ثبت کند. پیام انسانی کوتاه است و JSON خام با دکمه‌ی بازکردن جزئیات نمایش داده می‌شود.

## سطح‌بندی پیاده‌سازی

- **بحرانی**: شناسه‌ی پایدار، preview بدون write، snapshot/نسخه، جداسازی scope، جلوگیری از overwrite و گزارش per-row.
- **بالا**: صف chunked، retry با backoff، read-back مارکت‌پلیس، undo و audit کامل.
- **متوسط**: rule selection، گروه‌های سفارشی، saved filters، virtualized rows و اعلان پایان job.
- **پایین**: قالب‌های آماده، رنگ‌بندی قابل تنظیم و میانبرهای بیشتر.

## قرارداد متن فارسی

«آماده‌ی اعمال»، «رد شد: قیمت تخفیف از قیمت پایه بیشتر است»، «در انتظار تأیید مارکت‌پلیس» و «تغییر هم‌زمان شناسایی شد» پیام‌های اصلی‌اند. شناسه‌ی فنی، JSON و متن اصلی سرویس فقط در جزئیات نمایش داده می‌شوند؛ پیام موفقیت فقط بعد از read-back معتبر صادر می‌شود.
