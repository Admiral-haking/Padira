# Multi-Panel Marketplace Product Creation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ایجاد کالا و واریانت‌ها را برای چند پنل دیجی‌کالا و باسلام به‌صورت هم‌زمانِ کنترل‌شده، durable و قابل‌پیگیری اجرا کنیم و برای هر مقصد، واریانت، request و read-back نتیجهٔ قابل مشاهده داشته باشیم.

**Architecture:** یک عملیات والد در `background_requests` برای درخواست کاربر ایجاد می‌شود و برای هر مقصد/غرفه یک job فرزند مستقل در `worker_jobs` ثبت می‌گردد. jobهای فرزند در lane مستقل هر پلتفرم اجرا می‌شوند؛ پنل‌های مستقل می‌توانند هم‌زمان پیش بروند، اما درخواست‌های یک vendor با rate-limit و ترتیب فعلی سریالی می‌مانند. پاسخ‌های پلتفرم‌ها به‌صورت evidence محدود، redacted و قابل مشاهده ذخیره می‌شوند و موفقیت فقط با read-back معتبر ثبت می‌شود.

**Tech Stack:** Next.js 15، React 19، TypeScript strict، MUI، Vitest، MongoDB/Mongoose، `sync-worker`، APIهای فعلی Digikala و Basalam.

**Spec:** `docs/superpowers/specs/marketplace-product-creation.md`

## Global Constraints

- محصول محلی، `productId` و `variantId` واقعی منبع حقیقت باقی می‌مانند.
- payload، endpoint خارجی، token، permission، قیمت، موجودی، reservation و منطق read-back فعلی تغییر نمی‌کنند.
- هیچ success فقط بر اساس enqueue، HTTP 2xx یا toast ثبت نمی‌شود؛ target identity و read-back لازم است.
- برای 429، timeout، 408، network reset و 5xx فقط retry محدود با backoff و jitter و احترام به `Retry-After` انجام می‌شود.
- خطاهای validation، authentication، authorization، duplicate و mapping بدون اصلاح ورودی retry خودکار نمی‌شوند.
- هیچ request/response شامل token، cookie، کلید API، تصویر binary یا دادهٔ حساس در لاگ/رابط نمایش داده نمی‌شود.
- schema یا collection جدید و migration دیتابیس اضافه نمی‌شود؛ از `background_requests`، `worker_jobs` و `ai_integration_events` فعلی با فیلدهای محدود Mixed استفاده می‌شود.
- عملیات چندپنلی بدون worker آماده، mutation خارجی انجام نمی‌دهد و وضعیت `blocked/worker_unavailable` را نشان می‌دهد.
- تست واقعی روی production، ایجاد کالای واقعی، تغییر موجودی، سفارش یا sync خارجی اجرا نمی‌شود.
- مسیر قدیمی single-destination تا پایان migration backward-compatible باقی می‌ماند.

## Review Focus

- تکرار submit یا retry نباید کالا/واریانت تکراری بسازد؛ تست fingerprint و dedupe در Task 1 و Task 2.
- چند درخواست برای یک vendor نباید هم‌زمان از rate-limit عبور کند، در حالی که vendorهای مستقل باید موازی باشند؛ تست lane/vendor در Task 3.
- HTTP 200 با read-back ناقص نباید success نمایش داده شود؛ تست classification و response evidence در Task 1 و Task 4.
- timeout، قطع worker و restart باید نتیجهٔ `pending_reconciliation` یا قابل ادامه بسازند، نه success جعلی؛ تست recovery در Task 3 و Task 5.
- پاسخ‌های بزرگ یا حساس نباید UI و Mongo را پر کنند؛ تست redaction، size cap و حذف headerهای حساس در Task 1 و Task 4.

---

### Task 1: قرارداد عملیات چندپنلی و evidence پاسخ

**Files:**
- Create: `src/services/marketplace/product-creation/orchestration-contract.ts`
- Create: `src/services/marketplace/product-creation/provider-response-evidence.ts`
- Create: `tests/marketplace-product-creation-orchestration.test.ts`
- Create: `tests/marketplace-product-creation-response-evidence.test.ts`

**Interfaces:**
- `ProductCreationDestination = { platform: 'digikala' | 'basalaam'; vendorId: string; categoryId: string }`
- `ProductCreationOperationStatus = 'accepted' | 'queued' | 'running' | 'succeeded' | 'partial' | 'pending_reconciliation' | 'failed' | 'cancelled' | 'blocked'`
- `buildProductCreationFingerprint(input: { sourceProductId: string; payload: Record<string, unknown>; destinations: ProductCreationDestination[] }): string`
- `buildChildDedupeKey(input: { operationFingerprint: string; destination: ProductCreationDestination }): string`
- `summarizeProductCreationOutcome(rows: Array<{ status: string; verified?: boolean; readback?: { verified?: boolean } }>): { status: ProductCreationOperationStatus; total: number; verified: number; pending: number; failed: number }`
- `buildProviderResponseEvidence(input: { platform: string; vendorId: string; requestId: string; attempt: number; startedAt: string; finishedAt: string; httpStatus?: number; request: unknown; response: unknown; readbackVerified?: boolean; error?: unknown }): ProviderResponseEvidence`

- [ ] **Step 1: Write failing tests** برای stable fingerprint، مرتب‌سازی destinationها، dedupe تفاوت vendor/category، نتیجهٔ partial و pending، HTTP 200 با read-back ناقص، حذف `authorization/cookie/token` و سقف اندازهٔ body.
- [ ] **Step 2: Run focused tests**

  Run: `npm test -- --run tests/marketplace-product-creation-orchestration.test.ts tests/marketplace-product-creation-response-evidence.test.ts`

  Expected: FAIL چون قراردادهای جدید هنوز وجود ندارند.

- [ ] **Step 3: Implement pure contracts** در دو فایل جدید. fingerprint باید deterministic باشد، evidence فقط خلاصهٔ redacted با سقف ثابت نگه دارد و status transport را از status business/read-back جدا کند.
- [ ] **Step 4: Run focused tests** و Expected: PASS.
- [ ] **Step 5: Commit** با پیام `feat: define multi-panel product creation contracts`.

### Task 2: عملیات والد و API orchestration در سایت

**Files:**
- Create: `src/services/marketplace/product-creation/orchestration.ts`
- Create: `src/app/api/marketplace/product-creation-operations/route.ts`
- Create: `src/app/api/marketplace/product-creation-operations/[id]/route.ts`
- Modify: `src/services/sync/worker-control-client.ts`
- Modify: `src/services/sync/background-request-service.ts`
- Modify: `tests/marketplace-product-creation-orchestration.test.ts`

**Interfaces:**
- `createMarketplaceProductCreationOperation(input: { sourceProductId: string; payload: Record<string, unknown>; destinations: ProductCreationDestination[] }): Promise<{ operationId: string; status: ProductCreationOperationStatus; children: Array<{ destination: ProductCreationDestination; jobId: string; status: string }> }>`
- `getMarketplaceProductCreationOperation(id: string): Promise<{ operationId: string; status: ProductCreationOperationStatus; destinations: unknown[]; summary: unknown; updatedAt: string } | null>`
- `retryMarketplaceProductCreationChildren(input: { operationId: string; childJobIds: string[] }): Promise<{ accepted: string[]; rejected: string[] }>`

- [ ] **Step 1: Extend tests** برای permission، source product required، حداقل یک destination، duplicate operation، child dedupe key و عدم enqueue مقصد تکراری.
- [ ] **Step 2: Run focused tests** و Expected: FAIL برای API/service جدید.
- [ ] **Step 3: Implement orchestration service** با استفاده از `BackgroundRequest` فعلی به‌عنوان parent و `enqueueStandaloneJob` برای childها. payload هر child باید `operationId`, `parentOperationId`, `platform`, `vendorId`, `categoryId` و همان payload اصلی را داشته باشد؛ mode داخلی به API خارجی ارسال نشود.
- [ ] **Step 4: Add POST/GET routes** با `products:write` برای ایجاد و مشاهدهٔ عملیات و POST actionهای `retry_selected` و `cancel`. retry فقط childهای انتخاب‌شده را قبول کند و قبل از enqueue وضعیت قبلی را بررسی کند.
- [ ] **Step 5: Implement aggregation** از child jobها و evidenceهای موجود؛ وضعیت parent با `all verified`, `partial`, `pending_reconciliation`, `failed` و `blocked` محاسبه شود و در refresh دوباره قابل بازیابی باشد.
- [ ] **Step 6: Run focused tests** و Expected: PASS.
- [ ] **Step 7: Commit** با پیام `feat: orchestrate multi-panel product creation`.

### Task 3: اجرای هم‌زمان کنترل‌شده در sync-worker

**Files:**
- Modify: `sync-worker/src/types.ts`
- Modify: `sync-worker/src/config.ts`
- Modify: `sync-worker/src/runner.ts`
- Modify: `sync-worker/src/queue.ts`
- Modify: `sync-worker/src/db.ts`
- Modify: `sync-worker/src/legacy-register.ts`
- Modify: `sync-worker/src/control-api.ts`
- Create: `sync-worker/src/marketplace-product-creation.ts`
- Create: `sync-worker/src/marketplace-product-creation.test.ts`
- Modify: `sync-worker/src/job-completion.ts`

**Interfaces:**
- Add job type `marketplace-product-create-basalaam` while preserving `marketplace-product-create` for Digikala.
- Add lane `basalaam` and `WORKER_BASALAAM_CONCURRENCY` with a safe default; retain `digikala` lane and current `WORKER_DIGIKALA_CONCURRENCY`.
- `executeMarketplaceProductCreationJob(job: JobDocument, signal: AbortSignal, context: { reportProgress: (progress: JobProgress) => Promise<boolean> }): Promise<Record<string, unknown>>`
- `classifyMarketplaceCreationFailure(input: { httpStatus?: number; error?: unknown; readbackVerified?: boolean }): { category: string; retryable: boolean; businessStatus: string }`

- [ ] **Step 1: Write failing worker tests** برای lane assignment، job migration، parallel vendorهای مستقل، serial بودن درخواست‌های یک vendor، wake-up فوری، timeout/pending و no-false-success.
- [ ] **Step 2: Run worker focused tests**

  Run: `cd sync-worker && npm test -- --run src/marketplace-product-creation.test.ts src/job-completion.test.ts src/job-lanes.test.ts`

  Expected: FAIL برای Basalam lane/job و scheduler contract جدید.

- [ ] **Step 3: Add Basalam job/lane** در types/config/runner و indexes migration-safe. queued jobهای جدید lane درست بگیرند؛ running jobهای فعلی دست‌کاری نشوند.
- [ ] **Step 4: Extract provider-neutral handler** که برای هر child فقط همان endpoint موجود را صدا بزند، `withVendorLimit` را روی `(platform, vendorId)` اعمال کند، progress واقعی بدهد و request/response evidence را محدود و redacted ذخیره کند.
- [ ] **Step 5: Add worker wake and parent aggregation hooks** پس از enqueue و پس از terminal child state؛ event identity باید بر اساس `jobId:attempt` idempotent باشد.
- [ ] **Step 6: Update completion policy** تا تنها read-back معتبر `succeeded/already_exists` شود و timeout/readback mismatch به `pending_reconciliation` یا `partial` برود.
- [ ] **Step 7: Run worker focused tests** و Expected: PASS.
- [ ] **Step 8: Commit** با پیام `feat: run marketplace creation in isolated provider lanes`.

### Task 4: پاسخ‌های پلتفرم، مشاهدهٔ request و امنیت داده

**Files:**
- Modify: `src/app/api/digikala/product-creation/route.ts`
- Modify: `src/app/api/basalaam/product-creation/route.ts`
- Modify: `src/services/marketplace/product-creation/linkage.ts`
- Modify: `sync-worker/src/marketplace-product-creation.ts`
- Create: `src/services/marketplace/product-creation/response-view.ts`
- Create: `tests/marketplace-product-creation-response-view.test.ts`

**Interfaces:**
- `ProviderResponseEvidence` must expose `attempt`, `requestId`, `platform`, `vendorId`, `startedAt`, `finishedAt`, `durationMs`, `httpStatus`, `providerStatus`, `classification`, `readbackVerified`, `requestSummary`, `responseSummary`, `redacted: true`.
- `buildResponseView(evidence: ProviderResponseEvidence): { title: string; severity: 'success' | 'warning' | 'error' | 'info'; lines: string[] }`.

- [ ] **Step 1: Write failing tests** برای `HTTP 200 + TIMEOUT`، `HTTP 200 + readback mismatch`، 401/403/422/429/5xx، حذف secretها و نمایش response summary قابل فهم.
- [ ] **Step 2: Run focused tests** و Expected: FAIL.
- [ ] **Step 3: Normalize route envelopes** بدون تغییر payload خارجی: هر route باید `requestId`, `providerStatus`, `readbackChecks`, `businessStatus`, `failureCategory`, `attempts` و linkage status را در result قابل aggregation کند.
- [ ] **Step 4: Implement response view** برای نمایش درخواست/پاسخ به‌صورت خلاصه، نه raw secret-bearing body؛ bodyهای بزرگ truncate و با `truncated: true` علامت‌گذاری شوند.
- [ ] **Step 5: Run tests** و Expected: PASS.
- [ ] **Step 6: Commit** با پیام `feat: expose redacted marketplace request evidence`.

### Task 5: مانیتور زنده و رابط چندپنلی

**Files:**
- Create: `src/views/admin/marketplace-product-creation/use-product-creation-operation.ts`
- Create: `src/views/admin/marketplace-product-creation/ProductCreationDestinationMatrix.tsx`
- Create: `src/views/admin/marketplace-product-creation/ProductCreationOperationMonitor.tsx`
- Create: `src/views/admin/marketplace-product-creation/ProductCreationResponseInspector.tsx`
- Modify: `src/views/admin/marketplace-product-creation/index.tsx`
- Modify: `src/views/admin/marketplace-product-creation/use-product-creation-form-state.ts`
- Modify: `src/views/admin/marketplace-product-creation/ProductCreationResultCard.tsx`
- Create: `tests/marketplace-product-creation-operation-ui.test.ts`

**Interfaces:**
- `useProductCreationOperation(operationId: string | null, options?: { intervalMs?: number; onUpdate?: (snapshot: OperationSnapshot) => void })`
- `ProductCreationDestinationMatrix` accepts `destinations`, `availableVendors`, `contextByDestination`, `onChange` and renders unavailable/stale states without guessing IDs.
- `ProductCreationOperationMonitor` renders parent summary, one row per destination, child job ID, attempts, progress, last update, request evidence and per-variant read-back.

- [ ] **Step 1: Write failing UI contract tests** برای انتخاب چند vendor، reset selection، polling یک‌ثانیه‌ای، stop روی terminal، نمایش queued/running/partial/pending، operation/job IDs، retry انتخابی، RTL و accessible names.
- [ ] **Step 2: Run focused UI tests** و Expected: FAIL.
- [ ] **Step 3: Replace single `platform/vendor` submit state** با destination matrix؛ single destination همچنان همان payload/behavior قبلی را حفظ کند.
- [ ] **Step 4: Implement polling hook** با `AbortController`, interval پیش‌فرض `1000ms`, backoff کوتاه هنگام خطای موقت و توقف روی terminal. هر update باید snapshot را به UI بدهد، نه فقط در پایان.
- [ ] **Step 5: Implement monitor** با summary `کل/در حال اجرا/تأییدشده/ناقص/نیازمند بررسی/خطا`، progress واقعی، فیلتر مقصد/وضعیت و response inspector.
- [ ] **Step 6: Add keyboard/RTL/mobile behavior**: table overflow کنترل‌شده، target حداقل ۴۴px، `role=status/alert`, focus-visible و عدم نمایش secret.
- [ ] **Step 7: Run focused UI tests** و Expected: PASS.
- [ ] **Step 8: Commit** با پیام `feat: add live multi-panel creation monitor`.

### Task 6: retry، cancel، recovery و عملیاتی‌سازی

**Files:**
- Modify: `src/app/api/marketplace/product-creation-operations/[id]/route.ts`
- Modify: `src/services/marketplace/product-creation/orchestration.ts`
- Modify: `sync-worker/src/control-api.ts`
- Modify: `sync-worker/src/queue.ts`
- Create: `tests/marketplace-product-creation-recovery.test.ts`
- Create: `sync-worker/src/marketplace-product-creation-recovery.test.ts`

- [ ] **Step 1: Write failing tests** برای retry فقط childهای failed/pending، رد retry برای running/succeeded، cancel قبل از claim، restart/reclaim، duplicate retry و حفظ attempt evidence.
- [ ] **Step 2: Run focused tests** و Expected: FAIL.
- [ ] **Step 3: Implement manual selected retry** با preview شامل destination, product/variant, supplier code, previous status, reason, attempts و request ID؛ retry key جدید ولی مرتبط با parent باشد.
- [ ] **Step 4: Implement cancel semantics**: queued child قابل cancel، running فقط با abort/lease فعلی متوقف شود، terminal job overwrite نشود.
- [ ] **Step 5: Implement recovery**: worker restart queued/reclaimed را ادامه دهد، parent aggregation دوباره از child durable state ساخته شود و `unknown` به‌طور پیش‌فرض success نشود.
- [ ] **Step 6: Run recovery tests** و Expected: PASS.
- [ ] **Step 7: Commit** با پیام `feat: harden marketplace creation retry and recovery`.

### Task 7: performance، observability و مستندات

**Files:**
- Modify: `sync-worker/src/control-api.ts`
- Modify: `src/services/marketplace/product-creation/orchestration.ts`
- Create: `scripts/benchmark-marketplace-product-creation.mts`
- Create: `docs/marketplace-product-creation-multi-panel.md`
- Create: `tests/marketplace-product-creation-observability.test.ts`

- [ ] **Step 1: Write failing tests** برای metricهای `enqueueLag`, `timeToRunning`, `timeToFirstResponse`, `readbackDuration`, `totalDuration`, `retryCount`, `http429Count`, `activeByLane` و redacted correlation IDs.
- [ ] **Step 2: Run focused tests** و Expected: FAIL.
- [ ] **Step 3: Implement metrics** روی parent/child result و worker health، بدون ثبت credential یا body حساس.
- [ ] **Step 4: Add fixture benchmark** با provider mock/staging-safe که چند vendor مستقل و یک vendor مشترک را اجرا کند؛ median/p95 را جداگانه برای enqueue، first response و read-back گزارش کند.
- [ ] **Step 5: Document** state machine، lane ownership، idempotency scope، retry matrix، response evidence، UI meanings، rollback و known limitations.
- [ ] **Step 6: Run observability tests** و Expected: PASS.
- [ ] **Step 7: Commit** با پیام `docs: document multi-panel creation operations`.

### Task 8: verification نهایی بدون mutation خارجی

**Files:**
- Modify only files identified by previous tasks if a verification fix is required.

- [ ] **Step 1: Ghalb focused tests** برای orchestration، payload، linkage، response evidence، UI contract و retry.
- [ ] **Step 2: Sync-worker focused tests** برای lanes، vendor limits، progress، completion و recovery.
- [ ] **Step 3: Full checks**

  Run sequentially:

  ```bash
  cd /home/alikheiri/eco/padira-site
  npm run lint
  npx tsc --noEmit
  npm run format:check
  npm run check:components
  npm test
  npm run build

  cd /home/alikheiri/eco/sync-worker
  npm run lint
  npx tsc --noEmit
  npm test
  npm run build
  ```

- [ ] **Step 4: Read-only smoke**: صفحهٔ admin، انتخاب چند مقصد، preview، ایجاد operation در fixture/local، polling، response inspector، retry preview، RTL/mobile و worker `/health`; هیچ endpoint واقعی creation یا mutation production فراخوانی نشود.
- [ ] **Step 5: Benchmark fixture**: median/p95 ثبت شود؛ هیچ latency improvement قطعی بدون تکرار کافی ادعا نشود.
- [ ] **Step 6: Final review**: `git diff --check`، بررسی `.env` و secret scan، سپس گزارش `verified/partial/blocked/unknown` و rollback با revert commitهای taskها.

## State and retry matrix

Parent operation:

`accepted → queued → running → succeeded | partial | pending_reconciliation | failed | cancelled | blocked`

Child destination job:

`queued → running → succeeded | partial | pending_reconciliation | failed | cancelled`

Rules:

- `succeeded` فقط وقتی همهٔ variantهای مورد انتظار target identity و read-back معتبر دارند.
- `partial` وقتی بخشی verified و بخشی failed/unknown است.
- `pending_reconciliation` برای timeout، accepted-without-readback یا mismatch قابل بررسی مجدد.
- `blocked` فقط برای worker unavailable، credential/configuration unavailable یا destination context ناقص؛ هیچ mutation در این حالت انجام نمی‌شود.
- retry خودکار فقط برای transient transport/upstream errors با سقف attempt فعلی؛ retry دستی برای childهای انتخاب‌شده با preview.

## Rollback and deployment boundary

- این فاز migration یا حذف external product انجام نمی‌دهد و rollback نرم‌افزار با revert commitهای taskها انجام می‌شود.
- jobهای running در rollback قطع نمی‌شوند؛ پس از استقرار نسخهٔ قبلی، state موجود read-only بررسی و در صورت نیاز از مسیر retry/reconciliation فعلی ادامه داده می‌شود.
- deployment، restart worker و creation واقعی در panelها خارج از این plan است و approval جداگانه می‌خواهد.
