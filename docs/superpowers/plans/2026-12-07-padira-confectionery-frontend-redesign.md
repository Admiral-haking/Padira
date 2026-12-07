# Padira Confectionery Frontend Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** تبدیل storefront و پنل مدیریت پادیرا به رابط فروشگاهی لوازم قنادی با هویت «کارگاه تازه‌پزِ معاصر» و shadcn/ui به‌عنوان سیستم رابط مشترک، بدون تغییر دیتابیس، schema یا منطق اصلی خرید.

**Architecture:** CSS variables سه‌لایهٔ primitive → semantic → component در `src/styles/tailwind.css` و توکن‌های TypeScript، منبع واحد ظاهر public و admin خواهند بود. shadcn/ui/Radix و Tailwind CSS v4 لایهٔ UI جدید را می‌سازند؛ MUI فقط تا زمان مهاجرت صفحه‌های legacy باقی می‌ماند و در هر صفحهٔ بازطراحی‌شده نقش بصری رقیب ندارد. دادهٔ تستی به‌صورت fallback محلی در فرانت مصرف می‌شود و به MongoDB نوشته نمی‌شود.

**Tech Stack:** Next.js 15 App Router، React 19، TypeScript، Tailwind CSS v4، shadcn/ui، Radix UI، `class-variance-authority`، `clsx`/`tailwind-merge`، Lucide، MUI legacy، Vitest، MongoDB موجود.

**Spec:** `docs/superpowers/specs/2026-12-07-padira-confectionery-redesign-design.md`

## Global Constraints

- موضوع فروشگاه «لوازم قنادی» است: مواد اولیه، ابزار، قالب، تزئین، بسته‌بندی و تجهیزات؛ نه فروش شیرینی آماده.
- محصولات فاز اول کالاهای آمادهٔ موجود هستند؛ دیتابیس و schema تغییر نمی‌کنند.
- checkout، سبد، پرداخت، احراز هویت و سفارش رفتار فعلی خود را حفظ می‌کنند؛ فقط presentation و feedback تغییر می‌کند.
- shadcn/ui و Tailwind CSS v4 برای storefront و پنل مدیریت هر دو استفاده می‌شوند.
- در فاز اول از داده و دارایی تستی مرتبط با ابزار و مواد قنادی استفاده می‌شود؛ ورود کاتالوگ واقعی با ادمین انجام می‌شود.
- رنگ‌های اولیه: وانیل `#FFF8EC`، اسپرسو `#2C1A16`، گیلاس `#A93643`، کره `#E5B94F`، پسته `#8FA477`، پوسته `#E7DCCF`.
- فونت اصلی Peyda محلی موجود است و فونت خارجی به critical path اضافه نمی‌شود.
- سامانه‌های ورکر، هلو، باسلام، اسنپ‌شاپ، دیجیکالا و پیامک گروهی قاصدک فعال نمی‌شوند.
- مسیر موقت ورود برای `09354395264` فقط با env صریح، audit و rate limit فعال می‌شود؛ پیش‌فرض production خاموش است و backdoor ثابت در کد قرار نمی‌گیرد.
- هر primitive جدید باید RTL، keyboard navigation، focus-visible، WCAG AA و reduced motion را رعایت کند.

## Review Focus

- **کلاس‌ها و CSS variablesای که Tailwind آن‌ها را scan نمی‌کند:** utilityها باید statically discoverable باشند؛ تست foundation وجود tokenها و عدم استفادهٔ raw hex در UI جدید را pin می‌کند.
- **تداخل MUI legacy با shadcn در یک سطح:** صفحهٔ migrated باید فقط از component contract جدید برای chrome استفاده کند؛ تست shell/admin این مرز را بررسی می‌کند.
- **دادهٔ تستیِ ناقص یا نبود media:** کارت و hero باید با fallback مرتبط با لوازم قنادی render شوند و layout shift نداشته باشند؛ تست content contract این حالت را pin می‌کند.
- **RTL و mobile overlay:** منوی mobile، filter sheet، cart drawer و dialog باید focus را نگه دارند و در عرض ۳۶۰px overflow ندهند؛ تست‌های accessibility و responsive این مسیرها را پوشش می‌دهند.
- **ورود موقت ناامن:** fallback فقط با env کامل، خارج از production پیش‌فرض و بدون بازگرداندن code در response مجاز است؛ تست auth fallback این شرایط را pin می‌کند.

---

### Task 1: Establish the Padira shadcn foundation and token bridge

**Files:**
- Create: `components.json`
- Create: `src/theme/padira-tokens.ts`
- Modify: `src/styles/tailwind.css`
- Modify: `src/app/layout.tsx`
- Modify: `src/theme/design-system.ts`
- Modify: `src/theme/schema/light.ts`
- Modify: `src/theme/theme.ts`
- Create/modify: `src/components/ui/{alert,checkbox,command,dialog,drawer,dropdown-menu,form,input,label,navigation-menu,pagination,radio-group,select,separator,sheet,skeleton,switch,table,tabs,textarea}.tsx`
- Test: `tests/padira-shadcn-foundation.test.ts`

**Interfaces:**
- Produces `padiraBrandTokens` with primitive, semantic and component token groups for both CSS and TypeScript consumers.
- Keeps `cn(...inputs: ClassValue[]): string` as the shared class merge helper.
- Exposes shadcn components through `@/components/ui/*` with the standard Radix/shadcn prop contracts.

- [ ] **Step 1: Write the failing foundation contract test** asserting the six approved brand values, RTL/Peyda settings, `components.json`, global Tailwind import, and the required component files.
- [ ] **Step 2: Run `npx vitest run tests/padira-shadcn-foundation.test.ts` and verify it fails** because the token bridge and component contract are incomplete.
- [ ] **Step 3: Add the shadcn configuration and only the primitives used by the plan** using the existing Tailwind v4 setup; keep preflight disabled to avoid resetting MUI legacy pages.
- [ ] **Step 4: Implement `padiraBrandTokens` and map it to semantic CSS variables**; connect MUI palette values to the same semantic values without making MUI the public styling API.
- [ ] **Step 5: Run the focused test and `npx tsc --noEmit`**; expected: PASS and no type errors.
- [ ] **Step 6: Commit** with `git add components.json src/styles/tailwind.css src/app/layout.tsx src/theme src/components/ui tests/padira-shadcn-foundation.test.ts && git commit -m "feat: establish Padira shadcn foundation"`.

### Task 2: Add test content, pastry-supplies copy, and brand-safe fallbacks

**Files:**
- Create: `src/content/padira-demo-content.ts`
- Create: `public/posters/padira-home-hero.svg`
- Create: `public/posters/padira-category-materials.svg`
- Create: `public/posters/padira-category-tools.svg`
- Modify: `src/config/padira.ts`
- Modify: `src/app/(public)/page.tsx`
- Modify: `src/app/(public)/store/page.tsx`
- Modify: `src/app/layout.tsx`
- Modify: `src/app/manifest.ts`
- Modify: `src/views/home/components/{hero-slider,home-intro,categories,benefits,newest,popular,discount}.tsx`
- Modify: `src/layout/core/footer.tsx`
- Test: `tests/padira-content-contract.test.ts`

**Interfaces:**
- `PADIRA_DEMO_CATEGORIES` is a readonly list of `{ slug: string; label: string; description: string; imageSrc: string }`.
- `PADIRA_DEMO_COPY` contains the home/store/SEO labels for tools and ingredients.
- `resolvePadiraDemoAsset(src: string | null | undefined): string` returns a related local fallback without writing to the database.

- [ ] **Step 1: Write tests** asserting that fallback content names tools/materials, points to local Padira assets, and contains no fashion or ready-made-pastry language.
- [ ] **Step 2: Run the focused content tests and confirm failure** against the existing fashion copy/assets.
- [ ] **Step 3: Add local SVG demo artwork** with the approved palette and simple ingredient/tool silhouettes; keep it clearly replaceable by admin media.
- [ ] **Step 4: Replace public fallback copy and legacy SEO defaults** while keeping runtime `appName` resolution and admin-editable content precedence.
- [ ] **Step 5: Run `npm run lint`, the focused tests, and `npx prettier --check`** for the changed files; expected: PASS.
- [ ] **Step 6: Commit** with `git commit -m "feat: add Padira baking-supplies demo content"`.

### Task 3: Migrate the shared public shell to shadcn/ui

**Files:**
- Modify: `src/layout/index.tsx`
- Modify: `src/layout/core/{desktop-header,mobile-header,header-nav-row,header-primary-row,mobile-bottom-nav,footer}.tsx`
- Modify: `src/layout/components/{mega-menu,mega-menu-mobile,cart-button,cart-preview,search-button,top-promo-sticker}.tsx`
- Modify: `src/components/search/{storefront-search,suggestions-dropdown,index,pagination}.tsx`
- Create: `src/components/padira/public-shell.tsx`
- Test: `tests/padira-public-shell-contract.test.ts`

**Interfaces:**
- `PadiraPublicShell({ children }: { children: React.ReactNode }): React.ReactNode` owns public chrome and the `main#main-content` landmark.
- Header actions keep their existing routes and callback contracts; visual controls use shadcn `Button`, `Sheet`, `Drawer`, `NavigationMenu`, `Command` and `Badge`.

- [ ] **Step 1: Write shell contract tests** for the skip link, `main#main-content`, RTL navigation, local logo, cart/account labels, and absence of old fashion navigation labels.
- [ ] **Step 2: Run the shell tests and verify failure** because the current shell is MUI-driven and has old storefront copy.
- [ ] **Step 3: Implement desktop and mobile header variants** with shadcn primitives and the Padira token classes; preserve all existing links, server loaders, cart count and login dialog triggers.
- [ ] **Step 4: Replace the mobile menu and cart preview overlays** with Radix-backed `Sheet`/`Drawer` while preserving focus return, Escape close and current cart actions.
- [ ] **Step 5: Run the shell tests plus `npm run lint`** and manually verify 360px/1024px layouts with the local dev server.
- [ ] **Step 6: Commit** with `git commit -m "feat: redesign Padira public shell"`.

### Task 4: Rebuild home, store listing, categories, and product cards

**Files:**
- Modify: `src/views/home/index.tsx`
- Modify: `src/views/home/components/{hero-slider,hero-slider.client,benefits,categories,configurable-banner,product-tabs,tabbed-product-section,section-link}.tsx`
- Modify: `src/app/(public)/store/page.tsx`
- Modify: `src/views/store/components/{StoreCategoryCircles,StoreCategoryHeader,StoreResultsToolbar,StoreFilterSidebar,StoreFilterGroup,StorePriceFilter,grid,grid-client,grid-skeleton,sort,filters}.tsx`
- Modify: `src/components/product/{card.product-card-view,card,card.shared,product-card-display-settings}.tsx`
- Test: `tests/padira-storefront-visual-contract.test.ts`

**Interfaces:**
- Existing loader return types remain unchanged.
- Product cards continue to accept `ProductCardProps` and preserve compare, stock, discount, variant, link and priority-image behavior.
- Demo fallback copy is read from `PADIRA_DEMO_COPY`; no Mongo writes or schema changes are introduced.

- [ ] **Step 1: Write tests** for the supply categories, product-card states, shadcn token usage, related local fallback artwork, and preserved product hrefs.
- [ ] **Step 2: Run the tests and verify failure** against the old fashion labels and MUI card chrome.
- [ ] **Step 3: Implement the new home composition**: tools/material hero, category tiles, high-use materials rail, useful tools rail, new arrivals, and future occasion slot.
- [ ] **Step 4: Rebuild store filters, toolbar, category tiles and product grid** with shadcn `Select`, `Sheet`, `Tabs`, `Card`, `Badge`, `Skeleton` and semantic empty/error states.
- [ ] **Step 5: Rebuild the product card visual contract** without changing controller calculations or product data shape; preserve discount, stock and compare behavior.
- [ ] **Step 6: Run focused storefront tests, `npm run check:components`, and `npm run lint`**; expected: PASS.
- [ ] **Step 7: Commit** with `git commit -m "feat: redesign Padira supply catalog surfaces"`.

### Task 5: Rebuild product detail, cart, checkout, and public auth presentation

**Files:**
- Modify: `src/views/product/components/{ProductMainGrid,ProductGallery,ProductBuyBox,ProductBuyBoxRows,ProductBuyBoxPrice,ProductTitleBlock,ProductVariantMatrix,AttributeControl,ColorAttributeControl,PdpSection,ProductSectionStack,ProductQuickSpecs,ProductSpecsTable,ProductDescription,ProductFaq,ProductPolicyBox,ProductSuggestionGrid}.tsx`
- Modify: `src/components/cart/{CartPageContent,CartSummary,CartSummaryLine,CartEmptyState,CartStockNotice,OfferInput,CheckoutPageHeader}.tsx`
- Modify: `src/app/(public)/cart/page.tsx`
- Modify: `src/views/payment/index.tsx`
- Modify: `src/app/(public)/payment/page.tsx`
- Modify: `src/app/(public)/auth/{AuthPageClient,AuthPageClient.auth-page-client-view,auth-page-otp}.tsx`
- Modify: `src/auth/login-dialog-content.tsx`
- Test: existing `tests/cart-checkout-focus.test.ts`, `tests/product-card-alignment.test.ts`, `tests/storefront-ux-contract.test.ts`, `tests/editor-accessibility.test.ts`

**Interfaces:**
- Existing cart context, server actions, payment routes, `ProductView` props and `LoginContextValue` remain unchanged.
- New visual components consume current product/cart/auth values and return the same callbacks and route transitions.

- [ ] **Step 1: Extend focused tests** to assert product spec sections, cart feedback, checkout labels, auth focus states and shadcn primitive imports.
- [ ] **Step 2: Run focused tests and verify failure** against current MUI-heavy presentation.
- [ ] **Step 3: Implement the supply-oriented PDP** with product specs, brand/pack size/quantity, stock, variants, usage guidance, related products and accessible accordion/dialog states.
- [ ] **Step 4: Implement cart and checkout presentation** with shadcn `Sheet`, `Form`, `Input`, `Label`, `Select`, `RadioGroup`, `Alert` and `Skeleton`, preserving every current action and validation rule.
- [ ] **Step 5: Restyle login page and login dialog** with shadcn form primitives while preserving the OTP controller and Persian/Arabic digit normalization.
- [ ] **Step 6: Run the focused tests, `npm run lint`, and keyboard/manual checks** for PDP, cart, payment and auth at mobile and desktop widths.
- [ ] **Step 7: Commit** with `git commit -m "feat: redesign Padira purchase flows"`.

### Task 6: Establish the shadcn admin shell and shared admin primitives

**Files:**
- Modify: `src/app/admin/layout.tsx`
- Modify: `src/layout/admin/admin-layout-wrapper.tsx`
- Modify: `src/layout/admin/admin-theme.tsx`
- Modify: `src/layout/admin.tsx`
- Modify: `src/layout/core/{admin-header,admin-header-mobile,admin-drawer,admin-breadcrumbs}.tsx`
- Modify: `src/components/admin/{page-shell,design-system,admin-tokens,surface,status-badge,stat-tile,data-list,data-list-header,data-list-toolbar,data-table-pagination,form-system}.tsx`
- Create: `src/components/admin/admin-shadcn-bridge.tsx`
- Test: `tests/admin-shadcn-foundation.test.ts`

**Interfaces:**
- `AdminPage`, `AdminPageHeader`, `AdminCard`, `AdminEmptyState`, `AdminSurface`, `AdminStatus` keep their existing exported names and prop types unless a backwards-compatible optional prop is added.
- `AdminShadcnBridge` exposes shared class/token helpers for page shell, table, form, status and overlay variants.

- [ ] **Step 1: Write shared-admin contract tests** for exported interfaces, token use, responsive dialog behavior, keyboard focus and no new raw MUI styling in migrated primitives.
- [ ] **Step 2: Run focused admin tests and verify failure** against the current MUI shared primitives.
- [ ] **Step 3: Implement shadcn page shell, cards, buttons, badges, tables, pagination, forms and overlay wrappers** while preserving data loading and callback contracts.
- [ ] **Step 4: Add the admin bridge and migrate the header/drawer/breadcrumb chrome**; keep MUI provider only where an un-migrated legacy page still needs it.
- [ ] **Step 5: Run `npm run check:components`, focused admin tests, `npm run lint`, and `npx tsc --noEmit`**.
- [ ] **Step 6: Commit** with `git commit -m "feat: establish Padira shadcn admin shell"`.

### Task 7: Migrate admin commerce and catalog surfaces

**Files:**
- Modify: `src/app/admin/catalog/**`
- Modify: `src/app/admin/orders/**`
- Modify: `src/app/admin/offers/**`
- Modify: `src/app/admin/inventory-comparison/**`
- Modify: `src/app/admin/inventory-events/**`
- Modify: `src/app/admin/inventory-risk/**`
- Modify: `src/app/admin/stock-notifications/**`
- Modify: `src/app/admin/transport/**`
- Modify: `src/app/admin/tracking/**`
- Modify: `src/app/admin/tapin/**`
- Modify: `src/views/admin/catalog/**`
- Modify: `src/views/admin/orders/**`
- Modify: `src/views/admin/inventory/**`
- Modify: `src/views/admin/labels/**`
- Test: existing catalog/order/inventory tests plus `tests/admin-commerce-shadcn-contract.test.ts`

**Interfaces:**
- All existing server actions, API request payloads, form schemas, table row DTOs and mutation callbacks remain unchanged.
- The migrated pages consume Task 6 primitives and `src/components/ui/*`; no page introduces a second token palette.

- [ ] **Step 1: Write contract tests** asserting the catalog/product/order/inventory pages import the shared shadcn admin primitives and preserve their existing API route strings.
- [ ] **Step 2: Run focused tests and capture the expected failures** from MUI-only page chrome.
- [ ] **Step 3: Migrate catalog/product/category/variant forms and tables** to shadcn `Form`, `Input`, `Select`, `Tabs`, `Table`, `Dialog`, `AlertDialog` and `Badge` without changing validation or payload builders.
- [ ] **Step 4: Migrate orders, offers, inventory, labels, transport and Tapin views** to the shared page shell and responsive table/card patterns.
- [ ] **Step 5: Run the focused domain/UI tests and `npm run check:components`**; expected: business assertions remain green and UI contract tests pass.
- [ ] **Step 6: Commit** with `git commit -m "feat: migrate Padira commerce admin surfaces to shadcn"`.

### Task 8: Migrate remaining admin content, settings, reports, and disabled integrations

**Files:**
- Modify: `src/app/admin/{page.tsx,accounting,ai,audit-logs,bale,blog,brand,campaign-links,customer-monitoring,developer,digikala,error-logs,faratamas,help,holoo,integrations,labels,marketplace-health,marketplace-linkage,marketplace-product-creation,media,notification-flows,payment-quality,pages,product-questions,reviews,sales-reports,seo,settings,slide,snapp,voice,wms}/**`
- Modify: `src/views/admin/{blog,basalaam,digikala,holoo,marketplace-product-creation,snapp}/**`
- Modify: `src/layout/components/{admin-menu,admin-menu-view,admin-menu-section,admin-navigation}.tsx`
- Test: `tests/admin-remaining-shadcn-contract.test.ts`

**Interfaces:**
- Disabled integration routes remain blocked/hidden by `src/config/padira.ts`; styling changes must not re-enable API calls or navigation.
- Existing admin permissions, developer-protected paths and server actions remain unchanged.

- [ ] **Step 1: Write a route inventory contract** covering every `/admin` group and asserting disabled systems remain disabled.
- [ ] **Step 2: Run the inventory test and identify the remaining MUI-only surfaces.**
- [ ] **Step 3: Migrate blog/content/settings/media/reporting/SEO/WMS and developer surfaces** in batches using Task 6 components and preserving route/action contracts.
- [ ] **Step 4: Migrate integration pages to shadcn empty/disabled states** without removing existing guards or enabling providers.
- [ ] **Step 5: Run the complete admin test subset, lint, typecheck and component-size checks.**
- [ ] **Step 6: Commit** with `git commit -m "feat: complete Padira admin visual migration"`.

### Task 9: Add the controlled temporary login fallback for 09354395264

**Files:**
- Create: `src/auth/dev-login-fallback.ts`
- Modify: `src/app/api/auth/request-code/route.ts`
- Modify: `src/app/api/auth/verify-code/route.ts`
- Modify: `src/auth/login-context.tsx`
- Modify: `.env.example`
- Modify: `README.md`
- Test: `tests/dev-login-fallback.test.ts`

**Interfaces:**
- `getDevLoginFallbackConfig(): { enabled: boolean; phone: string; code: string } | null` is server-only and reads `PADIRA_DEV_LOGIN_FALLBACK`, `PADIRA_DEV_LOGIN_PHONE`, and `PADIRA_DEV_LOGIN_CODE`.
- `isDevLoginFallbackPhone(phone: string): boolean` normalizes Persian/Arabic/Latin Iranian phone formats.
- `verifyDevLoginFallbackCode(phone: string, code: string): boolean` performs a timing-safe comparison and never returns the configured code to the client.

- [ ] **Step 1: Write failing auth tests** for missing env, malformed code, production default-off, phone normalization, rate limiting, audit event and no code leakage in request/verify responses.
- [ ] **Step 2: Run `npx vitest run tests/dev-login-fallback.test.ts` and verify failure.**
- [ ] **Step 3: Implement the server-only fallback** so a matching phone can create the same hashed login-code record without an SMS provider only when the explicit flag and code are configured; reuse existing JWT/user creation and developer-role logic.
- [ ] **Step 4: Add a non-sensitive client message** that the test code must be supplied by the operator; keep the normal OTP UI and API contract intact.
- [ ] **Step 5: Document server-only setup with an empty `.env.example` value** and do not commit a phone/code pair as a secret or auto-enabled production setting.
- [ ] **Step 6: Run focused auth tests, `npm run lint`, `npx tsc --noEmit` and the existing auth/security test subset.**
- [ ] **Step 7: Commit** with `git commit -m "feat: add controlled development login fallback"`.

### Task 10: Remove stale fashion references and complete SEO/content consistency

**Files:**
- Modify: `src/services/seo/metadataGenerator.ts`
- Modify: `src/app/(public)/{page.tsx,store/page.tsx,product/[slug]/page.tsx,search/page.tsx,blog/page.tsx}`
- Modify: `src/app/llms.txt/route.ts`
- Modify: `src/app/manifest.ts`
- Modify: `src/content/**`
- Modify: `src/layout/core/footer.tsx`
- Modify: `src/components/logo/index.tsx`
- Test: `tests/site-brand-leak.test.ts`, `tests/seo-guardrails.test.ts`, `tests/seo-legacy-boilerplate.test.ts`, `tests/padira-seo-content.test.ts`

**Interfaces:**
- Runtime `resolveStoreName()` and site-config precedence stay intact.
- Canonical URLs, JSON-LD shape, product metadata fields and crawler snapshots remain compatible.

- [ ] **Step 1: Add failing assertions** for the exact lوازم قنادی category language and absence of fashion/ready-made-pastry defaults in executable public strings.
- [ ] **Step 2: Run the SEO tests and verify failures** from current defaults such as «کیف، کفش و پوشاک».
- [ ] **Step 3: Update default metadata, manifest, llms, footer links and page copy** to tools/materials while preserving operator overrides and existing structured-data contracts.
- [ ] **Step 4: Run the SEO/security test subset and inspect generated metadata for `/`, `/store`, and a product route.**
- [ ] **Step 5: Commit** with `git commit -m "fix: align Padira SEO with baking supplies"`.

### Task 11: Verify the full redesign and prepare a controlled rollout

**Files:**
- Modify: `tests/{design-system-contract,public-theme-consistency,admin-theme-responsive,home-product-card-consistency,storefront-ux-contract}.test.ts` as needed
- Create: `tests/padira-redesign-smoke.test.ts`
- Modify: `README.md` and `docs/superpowers/specs/2026-12-07-padira-confectionery-redesign-design.md` with final verification notes

**Interfaces:**
- No production interface changes; this task validates all previous task contracts.

- [ ] **Step 1: Run `npm run format:check`.** Expected: all changed files match Prettier.
- [ ] **Step 2: Run `npm run lint`.** Expected: no lint errors.
- [ ] **Step 3: Run `npx tsc --noEmit`.** Expected: no type errors.
- [ ] **Step 4: Run the focused redesign/auth/SEO/admin tests, then `npm test -- --reporter=dot`.** Expected: all relevant tests pass and no unrelated regressions are introduced.
- [ ] **Step 5: Start the app with the documented local Mongo settings and capture manual checks** at 360px, 768px and 1440px for home, store, product, cart, auth and admin; verify keyboard navigation, focus, overlays and reduced motion.
- [ ] **Step 6: Run the production build with the required Mongo/JWT environment**; record any environment-only prerender limitation separately instead of claiming an unverified build.
- [ ] **Step 7: Review `git diff`, confirm no schema/model changes and no secrets, then commit** with `chore: verify Padira frontend redesign`.

## Handoff

Implementation should start only after this plan is reviewed. The recommended execution mode is **subagent-driven** because public shell, product flows, admin migration, and auth fallback have separate write scopes and benefit from fresh review gates; native execution is acceptable if the user prefers one continuous implementer.
