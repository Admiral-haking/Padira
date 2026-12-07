# Marketplace Product Creation UX Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** تبدیل ساخت محصول مارکت‌پلیس در پادیرا و پادیرا از فرم پراکنده به workflow روشن، مرحله‌ای، typed و قابل‌بازبینی، بدون تغییر قراردادهای provider.

**Architecture:** یک shell و قرارداد تجربهٔ مشترک در هر دو repo ساخته می‌شود؛ هر مرحله فقط هنگام فعال بودن render می‌شود و state واریانت‌ها همیشه آرایهٔ typed است. سرویس‌های submit، validation، read-back و APIهای موجود به‌عنوان adapter باقی می‌مانند. پادیرا همان رفتار را با توکن‌های مشکی/قرمز خود دریافت می‌کند.

**Tech Stack:** Next.js App Router، React، TypeScript strict، MUI، Vitest، RTL، APIهای فعلی product-creation.

**Spec:** `padira-site/docs/superpowers/specs/2026-11-09-marketplace-product-creation-ux-design.md` و نسخهٔ همتای آن در `saraye-hamid-site`.

## Global Constraints

- موفقیت ثبت فقط با `readbackVerified === true` یا `readback.verified === true` نمایش داده می‌شود.
- payload، endpoint خارجی، credential، env، قیمت، موجودی و منطق provider در این فاز تغییر نمی‌کنند.
- AI، JSON و رزرو کد ابزار کمکی‌اند و مسیر اصلی کاربر را اشغال نمی‌کنند.
- هیچ مرحلهٔ غیرفعال با `display:none` در DOM اصلی mount نمی‌شود.
- واریانت در state فرم به‌صورت JSON string نگهداری نمی‌شود.
- هر خطای validation باید هم در summary و هم کنار فیلد با لینک/تمرکز قابل دسترس باشد.
- حداقل اندازهٔ actionها ۴۴×۴۴ پیکسل و breakpointهای هدف ۳۶۰، ۴۱۲، ۷۶۸، ۱۲۸۰ و ۱۴۴۰ هستند.
- فایل‌های `.env`، دادهٔ واقعی و mutation تولیدی دست‌نخورده می‌مانند.

## Review Focus

- تغییر مقصد پس از دریافت context نباید دسته/واریانت قدیمی را بی‌صدا نگه دارد؛ تست reset مقصد در Task 2.
- پاسخ validation مقصد با فیلدهای nested باید به summary و فیلد درست وصل شود؛ تست mapping خطا در Task 1.
- بستن/بازکردن مرحله نباید state واریانت یا تصویر را از بین ببرد؛ تست حفظ draft در Task 2 و Task 4.
- import دیجی‌کالا، JSON نامعتبر و AI بدون proposal نباید dead-end یا success کاذب بسازند؛ تست منبع در Task 3.
- نتیجهٔ read-back ناقص نباید success سبز شود؛ تست result mapping در Task 5.

### Task 1: قرارداد UI workflow و اعتبارسنجی مرحله‌ای

**Files:**
- Create: `padira-site/src/views/admin/marketplace-product-creation/product-creation-workflow.ts`
- Create: `padira-site/tests/marketplace-product-creation-workflow.test.ts`
- Create: `saraye-hamid-site/src/views/admin/marketplace-product-creation/product-creation-workflow.ts`
- Create: `saraye-hamid-site/tests/marketplace-product-creation-workflow.test.ts`

**Interfaces:**
- `PRODUCT_CREATION_STEPS: readonly ProductCreationStep[]`
- `getNextProductCreationStep(current, state): number | null`
- `getPreviousProductCreationStep(current): number | null`
- `validateProductCreationStep(step, state): ProductCreationFieldIssue[]`
- `buildProductCreationSummary(state): { sourceLabel; destinationCount; variantCount; blockingIssues; pendingIssues }`
- `mapProductCreationIssues(input): ProductCreationFieldIssue[]`

- [ ] **Step 1: Write failing tests** برای next/back، قفل‌بودن مرحلهٔ بعد تا تکمیل نیازمندی، reset دسته هنگام تغییر vendor، summary و mapping مسیر nested.
- [ ] **Step 2: Run focused tests**: `npm test -- --run tests/marketplace-product-creation-workflow.test.ts` در هر دو repo؛ باید به‌دلیل نبود قرارداد fail شود.
- [ ] **Step 3: Implement pure workflow contract** بدون React و بدون API call؛ وضعیت `snapp` unsupported باید issue قابل‌فهم بسازد نه خطای عمومی.
- [ ] **Step 4: Run focused tests** و ثبت خروجی PASS.

### Task 2: استخراج shell، مسیر و footer مرحله‌ای

**Files:**
- Create: `padira-site/src/views/admin/marketplace-product-creation/ProductCreationShell.tsx`
- Create: `padira-site/src/views/admin/marketplace-product-creation/ProductCreationSummary.tsx`
- Create: `padira-site/src/views/admin/marketplace-product-creation/ProductCreationErrorSummary.tsx`
- Create: `padira-site/src/views/admin/marketplace-product-creation/ProductCreationStepFooter.tsx`
- Modify: `padira-site/src/views/admin/marketplace-product-creation/ProductCreationWorkflowProgress.tsx`
- Modify: `padira-site/src/views/admin/marketplace-product-creation/index.tsx`
- Create equivalent files under `saraye-hamid-site/src/views/admin/marketplace-product-creation/`
- Add/modify: focused component tests in both `tests/`

**Interfaces:**
- `ProductCreationShell({ step, summary, issues, children, onStepChange, onBack, onNext, onSave })`
- `ProductCreationStepFooter({ canGoBack, canGoNext, loading, onBack, onNext, primaryLabel })`
- `ProductCreationSummary({ summary, onEditStep })`

- [ ] **Step 1: Write failing component tests** برای render شدن فقط مرحلهٔ فعال، next/back labels، focus روی error summary و mobile bottom actions.
- [ ] **Step 2: Run tests** و مشاهدهٔ fail به‌علت نبود shell/contract.
- [ ] **Step 3: Implement shell**؛ مرحله‌ها با conditional render واقعی جدا شوند، نه `display:none`; stepper در mobile فشرده و keyboard accessible باشد.
- [ ] **Step 4: Move existing sections into shell** بدون تغییر submit payload یا provider API.
- [ ] **Step 5: Run focused tests و typecheck مربوط به فایل‌ها**.

### Task 3: ساده‌سازی منبع و مقصد و حذف ابزارهای مزاحم از مسیر اصلی

**Files:**
- Modify: `product-creation-source-selector.tsx`
- Modify: `product-creation-ai-panel.tsx`
- Modify: `ProductCreationCapabilityPanel.tsx`
- Modify: `ProductCreationDestinationMatrix.tsx`
- Modify: `use-product-creation-form-state.ts`
- Modify: `index.tsx` در هر دو repo
- Add: `tests/marketplace-product-creation-source-flow.test.ts` در هر دو repo

**Interfaces:**
- `ProductSourceSelector` باید `mode`, `onModeChange`, `onSelect`, `onManual` را بدون تغییر قرارداد محصول expose کند.
- `normalizeSourceResult(input): { source; product; variants; issues }` باید برای local/digikala/json/manual خروجی یکسان بدهد.
- مقصد single-first باشد؛ matrix فقط بعد از action «افزودن مقصد دیگر» باز شود.

- [ ] **Step 1: Write failing tests** برای JSON نامعتبر، import بدون دادهٔ واقعی، AI بدون proposal، انتخاب مقصد unsupported و reset context.
- [ ] **Step 2: Run focused tests** و مشاهدهٔ failure مورد انتظار.
- [ ] **Step 3: Implement source flow**؛ AI در accordion اختیاری و JSON در advanced section قرار گیرد، اما مسیر local/manual کامل و بدون dead-end بماند.
- [ ] **Step 4: Implement destination flow**؛ capability، vendor، category و product type در ترتیب وابسته نمایش داده شوند و هنگام تغییر parent reset شوند.
- [ ] **Step 5: Run focused tests و regressionهای source/capability فعلی**.

### Task 4: typed variant/media workspace و responsive editor

**Files:**
- Modify: `use-product-creation-form-state.ts` در هر دو repo
- Modify: `product-creation-variant-editor.tsx`
- Modify: `product-creation-attribute-editor.tsx`
- Modify: `product-creation-gallery.tsx`
- Create: `ProductCreationVariantDetailsDrawer.tsx` در هر دو repo
- Modify: `product-creation-payload.ts`
- Add: `tests/marketplace-product-creation-variant-workspace.test.ts` در هر دو repo

**Interfaces:**
- `ProductCreationVariantWorkspace({ rows, theme, onChange, onOpenDetails })`
- `ProductCreationVariantDetailsDrawer({ row, open, onClose, onChange })`
- `buildVariantWorkspaceSummary(rows): { total; missingCode; invalidPrice; invalidStock; missingMedia }`

- [ ] **Step 1: Write failing tests** برای آرایهٔ typed در هر دو پروژه، summary واریانت، edit drawer، حفظ state و responsive action labels.
- [ ] **Step 2: Run tests** و مشاهدهٔ failure قرارداد فعلی.
- [ ] **Step 3: Normalize state**؛ رشتهٔ JSON فقط هنگام backward-compatible payload parsing پذیرفته شود، نه در state داخلی.
- [ ] **Step 4: Implement single-first variant UI** با ستون‌های ضروری، جزئیات در drawer، bulk actions فقط پس از selection و gallery قابل‌فهم.
- [ ] **Step 5: Run focused tests و testهای gallery/payload فعلی**.

### Task 5: بازبینی، submit و نتیجهٔ قابل‌فهم

**Files:**
- Create: `ProductCreationReviewStep.tsx` در هر دو repo
- Modify: `ProductCreationResultCard.tsx`
- Modify: `ProductCreationOperationMonitor.tsx`
- Modify: `ProductCreationResponseInspector.tsx`
- Modify: `use-product-creation-submit.ts`
- Add: `tests/marketplace-product-creation-review.test.ts` در هر دو repo

**Interfaces:**
- `buildReviewChecklist(state, context): ReviewItem[]`
- `ProductCreationReviewStep({ checklist, destinations, onPreview, onSubmit, loading })`
- `mapResultToUserStatus(result): { label; severity; action?: 'reconcile' | 'retry' }`

- [ ] **Step 1: Write failing tests** برای checklist ناقص، preview قبل از submit، readback mismatch، timeout و verified واقعی.
- [ ] **Step 2: Run tests** و مشاهدهٔ failure.
- [ ] **Step 3: Implement review** با diff انسانی و حذف raw JSON از مسیر اصلی؛ JSON فقط در inspector بازشونده بماند.
- [ ] **Step 4: Implement result mapping**؛ success فقط با read-back معتبر، pending/mismatch با اقدام بررسی مجدد.
- [ ] **Step 5: Run focused tests و regressionهای submit/operation/result فعلی**.

### Task 6: همسان‌سازی تم پادیرا و پاک‌سازی معماری صفحه

**Files:**
- Modify: `saraye-hamid-site/src/views/admin/marketplace-product-creation/*`
- Modify: `saraye-hamid-site/src/layout/admin/admin-theme.tsx` فقط در صورت نیاز به token semantic مشترک
- Add: `tests/marketplace-product-creation-theme.test.ts`
- Keep: `docs/superpowers/specs/2026-11-09-marketplace-product-creation-ux-design.md`

- [ ] **Step 1: Write failing theme tests** برای یکسانی structure، contrast، focus-visible و تفاوت فقط در tokenهای visual.
- [ ] **Step 2: Implement theme override**؛ هیچ شرط رفتاری بر اساس سایت اضافه نشود.
- [ ] **Step 3: Run focused theme and component tests**.

### Task 7: verification نهایی و مرور runtime

**Files:**
- No new production behavior; update test snapshots/evidence only if required.

- [ ] **Step 1: Run focused tests** برای هر دو repo.
- [ ] **Step 2: Run `npm run lint`, `npm run format:check`, `npm run check:components` و `npm run build` در هر دو repo؛ failureهای baseline جداگانه ثبت شوند.
- [ ] **Step 3: Run route smoke test و browser verification در ۳۶۰، ۷۶۸ و ۱۲۸۰ پیکسل؛ مسیر local→destination→review را کامل طی کن.
- [ ] **Step 4: بررسی VCS diff و اطمینان از عدم تغییر `.env`، credential و payload provider.
- [ ] **Step 5: گزارش وضعیت هر معیار: PASS، FAIL یا NOT VERIFIED؛ قبل از هر ادعای تکمیل، evidence تازه ثبت شود.

## Rollback

تغییرات UI با revert commitهای همین plan برمی‌گردند. هیچ migration یا mutation خارجی
جزء این plan نیست. در صورت شکست یک مرحله، adapter قبلی نگه داشته می‌شود و deploy
انجام نمی‌گیرد.
