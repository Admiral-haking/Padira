# ممیزی سیستم — 2026-09-14 / commit `d3cf23fe` / محیط: checkout محلی

## دامنه و روش

این ممیزی فقط خواندنی بوده است، به‌جز ایجاد همین گزارش. به MongoDB، هلو،
مارکت‌پلیس‌ها، فایل تسویه رسمی و محیط production درخواست نزده‌ام. بنابراین هیچ
ادعایی دربارهٔ تعداد واقعی رکوردهای معیوب، پاسخ واقعی API یا ایندکس‌های ساخته‌شده
روی پایگاه‌داده نمی‌کند. مقادیر secrets در شواهد عمداً نمایش داده نشده‌اند.

### نقشهٔ سیستم

`Next.js API/UI` → `MongoDB/Mongoose`؛ دو public process و یک worker در PM2
(`ecosystem.config.js`). cron هر دقیقه endpointهای worker را برای دریافت سفارش و
همگام‌سازی موجودی می‌زند (`cron.sh:154-160`). صف پایدار `sync_jobs` مسیر میان cron
و سرویس‌های Digikala/Basalaam/Snapp است (`src/sync/queue.ts`). سایت، Digikala،
Basalaam و Snapp چهار منبع درآمد هستند (`src/services/accounting/revenueService.ts:14-25`).
هلو برای ارسال سند فروش/برگشت به‌کار می‌رود و تومان سایت را به ریال تبدیل می‌کند
(`src/services/holoo/sync-invoice-helpers.ts:8-16`).

### نقشهٔ داده

- سفارش سایت: `Invoice`؛ کلیدهای یکتای `number` و `(userId, checkoutAttemptKey)` در
  `src/models/orders/Invoice.ts:214-225`.
- سفارش‌های بازار: مجموعه‌های Digikala/Basalaam/Snapp؛ Basalaam برای
  `(vendorId,bslOrderId,bslOrderItemId)` ایندکس یکتا دارد
  (`src/models/basalaam/orders.ts:151`).
- صف: `sync_jobs` با ایندکس‌های غیر یکتا فقط روی status/runAfter و type/status
  (`src/models/sync/job.ts:44-45`).
- دفتر مالی: `accounting_journal_entries` با `(sourceType,sourceId)` یکتا و sparse
  (`src/models/accounting/Accounting.ts:48`).
- WMS: movement و reservation کلیدهای idempotency یکتا دارند
  (`src/models/wms/WmsMovement.ts:66`, `src/models/wms/WmsReservation.ts:47-57`).

## خلاصه

- تعداد یافته: BLOCKER=1، HIGH=3، MEDIUM=3، LOW=0، INFO=1.
- ۳ مورد بحرانی: secrets عملیاتی در Git، over-refund هم‌زمان، و job تکراری در صف.
- تغییر کاری انجام نشده است. در شروع ممیزی یک تغییر از قبل موجود در
  `src/services/accounting/revenueService.ts` و فایل untracked با نام `0` وجود داشت؛
  حفظ شده‌اند.

## یافته‌ها

### [BLOCKER-001] کلیدهای production و private key در تاریخچهٔ Git هستند

- مسیر/خط: `.env.production:1-63`، `.env.development:1-60`،
  `scripts/gsc-key.json` و `.gitignore:25-27`.
- شاهد (خروجی خام، مقادیر redacted):

  ```text
  $ git ls-files --stage .env.development .env.production scripts/gsc-key.json
  100644 ... 0 .env.development
  100644 ... 0 .env.production
  100644 ... 0 scripts/gsc-key.json

  $ sed -E 's/^([^#=]+)=.*/\1=<REDACTED>/' .env.production
  MONGO_URI=<REDACTED>
  JWT_SECRET=<REDACTED>
  TOROBPAY_CLIENT_SECRET=<REDACTED>
  DIGIPAY_CLIENT_SECRET=<REDACTED>
  SNAPPPAY_CLIENT_SECRET=<REDACTED>
  OPENAI_API_KEY=<REDACTED>
  SYNC_API_KEY=<REDACTED>
  HOLOO_PASSWORD=<REDACTED>
  TAPIN_WEBSERVICE_TOKEN=<REDACTED>

  $ node -e "...scripts/gsc-key.json..."
  {"type":"service_account","project_id":"padira",
   "client_email":true,"private_key":true,"private_key_id":true}
  ```

- چرا غیرمنطقی است: فایل‌ها tracked هستند و `.gitignore` صراحتاً فقط envهای local
  را ignore می‌کند. هر clone و هر نسخهٔ تاریخچه می‌تواند به credentials دسترسی داشته باشد.
- اثر: جعل JWT، دسترسی DB/هلو/درگاه پرداخت، اجرای sync و مصرف APIهای AI/GSC.
- اصلاح پیشنهادی: فوراً همهٔ مقادیر را rotate/revoke کنید؛ secrets را به secret manager
  منتقل و فایل‌ها را از شاخه و کل تاریخچه پاک‌سازی کنید. نمونهٔ بدون مقدار نگه دارید.
- آزمون پذیرش: `git log --all -- .env.production scripts/gsc-key.json` خروجی ندهد؛
  `git grep -I -nE 'PRIVATE KEY|JWT_SECRET=.+|MONGO_URI=.+@' $(git rev-list --all)`
  خروجی ندهد؛ credentialهای قدیمی در providerها رد شوند.

### [HIGH-002] درخواست‌های هم‌زمان refund می‌توانند از مبلغ پرداخت‌شده عبور کنند

- مسیر/خط: `src/services/accounting/refundService.ts:24-47` و `:53-68`.
- شاهد (خروجی خام):

  ```text
  24 const invoice = await InvoiceModel.findById(input.invoiceId);
  34 const existingCompleted = await RefundModel.aggregate([
  38 validateRefundAmount(amount, invoice.grandTotal, existingCompleted[0]?.amount ?? 0);
  39 const refund = await RefundModel.create({ ... status: 'requested' });
  53 const result = await cancelSnappPayPayment(input.invoiceId);
  60 refund.status = 'completed';
  65 await InvoiceModel.updateOne({ _id: invoice._id },
  67   { $set: { status: 'refunded', refundedAt: refund.completedAt } });
  ```

- چرا غیرمنطقی است: aggregate، validation، create و فراخوانی gateway در یک transaction
  یا compare-and-set نیستند. دو درخواست full-refund می‌توانند پیش از completed شدن
  دیگری هر دو aggregate را صفر ببینند و هر دو gateway call کنند. مدل `Refund` در
  بررسی static قید یکتای idempotency برای این عملیات نشان نمی‌دهد.
- اثر: بازپرداخت مضاعف و اختلاف میان invoice، Refund و gateway.
- اصلاح پیشنهادی: idempotency key یکتای `(invoiceId, gateway, operation)`، claim اتمیک
  invoice/refund قبل از gateway call، و transaction برای ثبت نتیجه؛ callback تکراری
  gateway باید همان refund قبلی را برگرداند.
- آزمون پذیرش: ۲۰ درخواست موازی full-refund برای یک invoice paid حداکثر یک gateway call
  و یک Refund completed بسازند؛ مجموع completed refunds هرگز از `grandTotal` بیشتر نشود.

### [HIGH-003] dedup صف read-then-create و بدون unique index است

- مسیر/خط: `src/sync/queue.ts:266-306`؛ `src/models/sync/job.ts:44-45`.
- شاهد (خروجی خام):

  ```text
  266 const queued = await SyncJobModel.findOne({ type, status: 'queued', ...dedupeMatch });
  285 const running = await SyncJobModel.findOne({ type, status: 'running', ...dedupeMatch });
  299 const job = await SyncJobModel.create({ type, payload, status: 'queued', ... });

  44 syncJobSchema.index({ status: 1, runAfter: 1, createdAt: 1 });
  45 syncJobSchema.index({ type: 1, status: 1, createdAt: -1 });
  ```

- چرا غیرمنطقی است: دو process (یا cron و worker) می‌توانند هر دو `findOne` را بدون
  نتیجه ببینند و هر دو `create` کنند. هیچ partial unique index برای job فعال دیده نشد.
- اثر: هم‌زمانی sync سفارش/موجودی، تکرار push به marketplace و تشدید oversell یا rate limit.
- اصلاح پیشنهادی: قید unique partial برای jobهای active متناسب با type/scope و upsert اتمیک؛
  duplicate-key را به «already queued» تبدیل کنید.
- آزمون پذیرش: ۱۰۰ enqueue موازی برای هر type/scope، دقیقاً یک document queued/running
  بسازد؛ نمونهٔ running با `queueBehindRunning` رفتار تعریف‌شده و قابل شمارش داشته باشد.

### [HIGH-004] webhook عمومی Digikala بدنهٔ نامحدود و تأییدنشده را persistent log می‌کند

- مسیر/خط: `middleware.ts:389-391`، `src/app/api/digikala/webhook/route.ts:20-46`.
- شاهد (خروجی خام):

  ```text
  389 if (pathname === '/api/digikala/webhook' && (method === 'POST' || method === 'GET')) {
  390   return NextResponse.next();
  391 }

  24 if (contentType.includes('application/json')) payload = await req.json().catch(() => null);
  27 else payload = await req.text().catch(() => '');
  32 logErrorLater({
  41   payload,
  44   signature: req.headers.get('x-signature') ?? req.headers.get('x-digikala-signature'),
  ```

- چرا غیرمنطقی است: middleware عمداً auth را رد می‌کند؛ route امضا را فقط log می‌کند و
  payload را بدون حد اندازه/shape به log می‌دهد.
- اثر: هر اینترنتی می‌تواند error/audit store را با دادهٔ دلخواه پر کند؛ دادهٔ حساسِ
  ارسال‌شده نیز در لاگ پایدار می‌ماند.
- اصلاح پیشنهادی: HMAC/provider signature را قبل از parse تأیید کنید، body-size limit و
  schema allow-list بگذارید، payload کامل را log نکنید و rate limit/WAF rule اضافه کنید.
- آزمون پذیرش: امضای غیردرست 401/403 و هیچ log payload نسازد؛ payload بزرگ 413؛ event
  معتبر تنها شناسهٔ allow-listed را ثبت کند.

### [MEDIUM-005] گزارش درآمد Basalaam هر status غیر-returned را فروش قطعی می‌شمارد

- مسیر/خط: `src/services/accounting/revenueService.ts:403-437` و `:424-435`.
- شاهد (خروجی خام):

  ```text
  424 const totals = emptyTotals('basalaam');
  428 if ((BSL_RETURNED_STATUS_IDS as readonly number[]).includes(Number(row._id))) {
  433 totals.orderCount += row.orders;
  434 totals.revenue += row.revenue;
  435 totals.itemCount += row.items ?? 0;
  ```

- چرا غیرمنطقی است: برخلاف سایت (`paid`) و Digikala (`processed`)، برای Basalaam allow-list
  فروش‌شده وجود ندارد. status ناشناخته، pending یا cancel جدید، اگر در چهار return-id
  نباشد، درآمد می‌شود.
- اثر: overstatement درآمد و مبنای نادرست برای تصمیم مالی/تسویه.
- اصلاح پیشنهادی: وضعیت‌های officially settled/fulfilled را با مستند vendor allow-list
  کنید؛ باقی را pending/unknown جداگانه نمایش دهید و با فایل تسویه تطبیق دهید.
- آزمون پذیرش: برای statusهای pending/canceled/unknown مقدار recognized revenue صفر و
  status breakdown غیرصفر باشد؛ status قطعی فقط پس از تایید کسب‌وکار وارد allow-list شود.

### [MEDIUM-006] cron قفل بیرونی ندارد و سه trigger دقیقه‌ای روی dedupe غیراتمیک تکیه دارند

- مسیر/خط: `cron.sh:154-160` و `src/sync/queue.ts:256-306`.
- شاهد (خروجی خام):

  ```text
  "* * * * * $WRAPPER_SCRIPT orders"
  "* * * * * sleep 20; $WRAPPER_SCRIPT stock-to"
  "* * * * * sleep 40; $WRAPPER_SCRIPT stock-from"
  ```

- چرا غیرمنطقی است: wrapper هیچ `flock`/lease ندارد. اجرای دقیقهٔ بعد حتی وقتی اجرای
  قبل هنوز request را تمام نکرده شروع می‌شود و تنها محافظ آن یافتهٔ HIGH-003 است.
- اثر: triggerهای هم‌پوشان، افزایش صف، و احتمال double sync.
- اصلاح پیشنهادی: lock مبتنی بر DB با unique lease اتمیک (اولویت) یا `flock` در wrapper؛
  timeout و alert برای lock-held اضافه کنید.
- آزمون پذیرش: اجرای هم‌زمان دو wrapper برای یک نوع job فقط یک enqueue مؤثر بسازد و دوم
  با status صریح `locked/already_queued` خارج شود.

### [MEDIUM-007] عملیات مالی خودکار refund بدون dry-run/feature flag اجرا می‌شود

- مسیر/خط: `src/app/api/admin/accounting/operations/route.ts:246-250` و
  `src/services/accounting/refundService.ts:48-68`.
- شاهد (خروجی خام):

  ```text
  246 else if (action === 'refund')
  247   result = await requestInvoiceRefund({ ... });
  48 if (payment.gateway !== 'snapppay' || amount !== invoice.grandTotal) { ... }
  53 const result = await cancelSnappPayPayment(input.invoiceId);
  ```

- چرا غیرمنطقی است: action مجاز accounting admin مستقیماً gateway cancellation را اجرا
  می‌کند؛ برای این تصمیم پولی هیچ feature flag، dry-run یا approval دوم در این مسیر نیست.
- اثر: خطای اپراتور یا token compromise می‌تواند بازپرداخت واقعی بسازد.
- اصلاح پیشنهادی: feature flag پیش‌فرض خاموش، preview/dry-run مستقل، approval دوم با
  audit immutable و سقف مبلغ/نرخ اعمال کنید.
- آزمون پذیرش: با flag خاموش درخواست فقط plan برگرداند و gateway call صفر باشد؛ با flag
  روشن، بدون approval معتبر 403 و با approval یک‌بار مصرف فقط یک call شود.

### [INFO-008] تست قرارداد درآمد Digikala با کد فعلی ناسازگار است

- مسیر/خط: `tests/accounting-revenue-service.test.ts:26` و
  `src/services/accounting/revenueService.ts:51`.
- شاهد (خروجی خام):

  ```text
  FAIL accounting revenue rules > uses the same explicit Digikala booked statuses...
  expected [ 'processed' ] to deeply equal [ 'pending', 'processed' ]
  ```

- چرا مهم است: worktree از قبل `DGK_BOOKED` را از pending+processed به processed تغییر
  داده، اما test هنوز قرارداد قبلی را enforce می‌کند؛ وضعیت مطلوب کسب‌وکار اکنون مبهم است.
- اثر: CI قرمز و خطر بازگشت ناخواسته به درآمدشناسی pending.
- اصلاح پیشنهادی: پس از تأیید صریح مالی، test و قرارداد گزارش را هم‌زمان به policy منتخب
  تغییر دهید؛ این ممیزی هیچ تغییری نداده است.
- آزمون پذیرش: test باید فقط statusهای تاییدشدهٔ policy را انتظار داشته باشد.

## پوشش محورها

| محور | شاهد بررسی | نتیجه |
| --- | --- | --- |
| منطق کسب‌وکار | statusهای revenue و تاریخ تهران (`revenueService.ts:46-85`) | HIGH-002, MEDIUM-005, INFO-008 |
| موجودی/مارکت‌پلیس | WMS idempotency و queue sync | HIGH-003, MEDIUM-006 |
| هلو و صف | marker/idempotency WMS و `sync_jobs` | HIGH-003, MEDIUM-006 |
| حسابداری/مالی | refund، journal unique source | HIGH-002, MEDIUM-007 |
| امنیت/کنترل دسترسی | middleware و webhook | BLOCKER-001, HIGH-004 |
| داده/صحت | schema/index static | HIGH-002, HIGH-003 |
| عملیات/پایداری | PM2/cron/queue retry | MEDIUM-006 |
| منطق غیرمنطقی | fallback status و action پولی خودکار | MEDIUM-005, MEDIUM-007 |

## مواردی که قابل اثبات نبودند

- شمار واقعی order/invoice/refund/marker تکراری، null/missing و وضعیت‌های متناقض:
  دسترسی read-only به MongoDB داده نشد؛ بنابراین query و raw result ندارم.
- این‌که ایندکس‌های تعریف‌شده در schema واقعاً روی production ساخته شده‌اند: نیازمند
  `db.<collection>.getIndexes()` در محیط مورد تأیید است.
- تطبیق مبلغ/کمیسیون/مالیات/برگشتی با فایل رسمی تسویهٔ هر marketplace: فایل رسمی ارائه نشده است.
- صحت status vocabulary Basalaam و وضعیت‌های قطعی درآمد: مستند/نمونهٔ رسمی vendor ارائه نشده است.
- وضعیت واقعی cron، PM2 restart policy، queue depth، log retention، backup و disaster recovery:
  فایل پیکربندی موجود است، اما host production قابل مشاهده نیست.
- وجود CSRF/CORS/rate limit سراسری در reverse proxy/WAF: پیکربندی runtime آن در workspace نیست.

## اجرای راستی‌آزمایی

```text
$ npm test -- --run tests/accounting-revenue-service.test.ts \
  tests/accounting-financial-core.test.ts tests/holoo-marker-idempotency.test.ts \
  tests/digikala-order-sync.test.ts tests/marketplace-stock-outbox.test.ts
Test Files  1 failed | 4 passed (5)
Tests       1 failed | 40 passed (41)
```

شکست تنها همان INFO-008 است. خروجی همچنین نشان داد import شدن invoice maintenance
scheduler در محیط test بدون `MONGO_URI` پیام خطا ثبت می‌کند؛ چون نتیجهٔ تست‌ها را
تغییر نداد و به دادهٔ production متصل نبود، به‌تنهایی یافتهٔ عملیاتی ثبت نشده است.
