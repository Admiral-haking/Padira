import { access } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import nextConfig from '../next.config';
import robots from '@/app/robots';
import { SITEMAP_SECTIONS } from '@/services/seo/sitemapRoutes';

const root = process.cwd();

async function exists(relativePath: string): Promise<boolean> {
  try {
    await access(path.join(root, relativePath));
    return true;
  } catch {
    return false;
  }
}

describe('SEO/build guards', () => {
  it('does not mask TypeScript build errors in production builds', () => {
    expect(nextConfig.typescript?.ignoreBuildErrors).toBe(false);
  });

  it('keeps baseline security headers enabled globally', async () => {
    const headers = await nextConfig.headers?.();
    const globalHeaders = headers?.find((entry) => entry.source === '/(.*)')?.headers ?? [];
    const headerKeys = globalHeaders.map((header) => header.key);

    expect(headerKeys).toEqual(
      expect.arrayContaining([
        'Content-Security-Policy',
        'Strict-Transport-Security',
        'Permissions-Policy',
        'X-DNS-Prefetch-Control',
        'X-Permitted-Cross-Domain-Policies',
      ]),
    );
  });

  it('keeps installability and telemetry routes present', async () => {
    await expect(exists('src/app/manifest.ts')).resolves.toBe(true);
    await expect(exists('src/components/web-vitals-reporter.tsx')).resolves.toBe(true);
    await expect(exists('src/app/api/client-vitals/route.ts')).resolves.toBe(true);
    await expect(exists('src/app/api/client-errors/route.ts')).resolves.toBe(true);
    await expect(exists('src/app/api/health/route.ts')).resolves.toBe(true);
  });

  it('uses the metadata-only product loader for sitemap generation', async () => {
    const sitemapRoutes = await readFile(
      path.join(root, 'src/services/seo/sitemapRoutes.ts'),
      'utf8',
    );
    expect(sitemapRoutes).toContain('loadSitemapProducts');
    expect(sitemapRoutes).not.toContain('loadActiveProducts');
  });

  it('keeps the root shell lean for mobile Lighthouse', async () => {
    const rootLayout = await readFile(path.join(root, 'src/app/layout.tsx'), 'utf8');
    const theme = await readFile(path.join(root, 'src/theme/theme.ts'), 'utf8');
    const themeProvider = await readFile(path.join(root, 'src/theme/index.tsx'), 'utf8');
    const banner = await readFile(
      path.join(root, 'src/layout/components/instagram-banner.tsx'),
      'utf8',
    );
    const avatarHelpers = await readFile(
      path.join(root, 'src/layout/components/user-button/helpers.ts'),
      'utf8',
    );
    const rootBrowsers = await readFile(path.join(root, '.browserslistrc'), 'utf8');
    const productCard = await readFile(
      path.join(root, 'src/components/product/card.shared.ts'),
      'utf8',
    );
    const productCardView = await readFile(
      path.join(root, 'src/components/product/card.product-card-view.tsx'),
      'utf8',
    );
    const appLayout = await readFile(path.join(root, 'src/app/layout.tsx'), 'utf8');
    const deferredEffects = await readFile(
      path.join(root, 'src/components/deferred-client-effects.tsx'),
      'utf8',
    );
    const apiMe = await readFile(path.join(root, 'src/app/api/me/route.ts'), 'utf8');
    const webVitals = await readFile(
      path.join(root, 'src/components/web-vitals-reporter.tsx'),
      'utf8',
    );
    const loginDialog = await readFile(path.join(root, 'src/auth/login-dialog.tsx'), 'utf8');
    const loginDialogContent = await readFile(
      path.join(root, 'src/auth/login-dialog-content.tsx'),
      'utf8',
    );
    const userButton = await readFile(
      path.join(root, 'src/layout/components/user-button/index.tsx'),
      'utf8',
    );

    // The guard is "the root layout always ships a non-empty meta description",
    // not the name of the constant holding it. That default is now built from the
    // resolved store name (buildDefaultDescription) instead of a hard-coded brand,
    // because both storefronts run this file — see tests/site-brand-leak.test.ts.
    expect.soft(rootLayout).toContain('buildDefaultDescription');
    expect
      .soft(rootLayout)
      .toContain('info?.description?.trim() || buildDefaultDescription(appName)');
    expect.soft(theme).toContain("weight: '400 900'");
    expect.soft(theme).not.toContain('Peyda-Bold.woff2');
    expect.soft(themeProvider).not.toContain('AppRouterCacheProvider');
    expect.soft(banner).toContain('w=414');
    expect.soft(banner).not.toContain('w=828');
    expect.soft(avatarHelpers).toContain('?w=48');
    expect.soft(rootBrowsers).toContain('chrome >= 109');
    expect.soft(productCard).toContain("ACCENT = 'var(--mui-palette-secondary-main)'");
    expect
      .soft(productCard)
      .toContain("ACCENT_CHANNEL = 'var(--mui-palette-secondary-mainChannel)'");
    expect.soft(productCardView).toContain("aria-label={inStock ? 'مشاهده و خرید' : 'ناموجود'}");
    expect.soft(productCardView).toContain('مشاهده و خرید');
    expect.soft(appLayout).not.toContain('ProgressBar');
    expect.soft(appLayout).toContain('DeferredClientEffects');
    expect.soft(appLayout).not.toContain('WebVitalsReporter');
    expect.soft(deferredEffects).toContain('requestIdleCallback');
    expect
      .soft(deferredEffects)
      .toContain("dynamic(() => import('@/components/web-vitals-reporter')");
    expect
      .soft(deferredEffects)
      .toContain("dynamic(() => import('@/components/customer-visit-tracker')");
    expect.soft(apiMe).not.toContain('no-store');
    expect.soft(webVitals).toContain('navigator.sendBeacon');
    expect.soft(loginDialog).toContain("dynamic(() => import('./login-dialog-content')");
    expect.soft(loginDialog).not.toContain('@mui/material');
    expect.soft(loginDialogContent).toContain('Dialog');
    expect.soft(userButton).toContain("dynamic(() => import('./account-drawer')");
    expect.soft(userButton).not.toContain('@mui/icons-material/LoginRounded');
  });

  it('keeps public browser telemetry ingestion bounded and uncacheable', async () => {
    const rateLimit = await readFile(
      path.join(root, 'src/observability/public-ingest-rate-limit.ts'),
      'utf8',
    );
    const clientErrors = await readFile(
      path.join(root, 'src/app/api/client-errors/route.ts'),
      'utf8',
    );
    const clientVitals = await readFile(
      path.join(root, 'src/app/api/client-vitals/route.ts'),
      'utf8',
    );

    expect.soft(rateLimit).toContain('DEFAULT_MAX_EVENTS');
    expect.soft(rateLimit).toContain('noContentNoStore');
    expect.soft(clientErrors).toContain('isPublicIngestRateLimited');
    expect.soft(clientVitals).toContain('isPublicIngestRateLimited');
    expect.soft(clientErrors).toContain('Cache-Control');
    expect.soft(clientVitals).toContain('Cache-Control');
    expect.soft(clientErrors).not.toContain('status: 204 })');
    expect.soft(clientVitals).not.toContain('status: 204 })');
  });

  it('keeps anonymous write endpoints behind the shared public write guard', async () => {
    const guardedRoutes = [
      'src/app/api/auth/request-code/route.ts',
      'src/app/api/auth/verify-code/route.ts',
      'src/app/api/auth/logout/route.ts',
      'src/app/api/reviews/submit/route.ts',
      'src/app/api/reviews/verify/route.ts',
      'src/app/api/offers/apply/route.ts',
      'src/app/api/transport/quote/route.ts',
    ];

    await expect(exists('src/lib/public-write-guard.ts')).resolves.toBe(true);

    for (const route of guardedRoutes) {
      const source = await readFile(path.join(root, route), 'utf8');
      expect.soft(source).toContain('guardPublicWrite');
    }
  });

  it('keeps auth cookies hardened for browser sessions', async () => {
    const source = await readFile(path.join(root, 'src/lib/auth.ts'), 'utf8');

    expect.soft(source).toContain('httpOnly: true');
    expect.soft(source).toContain("sameSite: 'lax'");
    expect.soft(source).toContain("priority: 'high'");
  });

  it('keeps sitemap index shards enumerated', () => {
    expect(SITEMAP_SECTIONS).toEqual(['static', 'products', 'categories', 'blog', 'pages']);
  });

  it('keeps Torob feed and media crawlable while generic API routes stay blocked', async () => {
    const result = await robots();
    const wildcard = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    expect(wildcard?.allow).toEqual(expect.arrayContaining(['/api/torob/', '/api/media/']));
    expect(wildcard?.disallow).toEqual(expect.arrayContaining(['/api/']));
  });

  it('keeps the legacy Torob products feed rich enough for product updates', async () => {
    const source = await readFile(path.join(root, 'src/app/api/torob/products/route.ts'), 'utf8');
    const media = await readFile(path.join(root, 'src/app/api/torob/media/[id]/route.ts'), 'utf8');
    const feed = await readFile(path.join(root, 'src/services/torob/product-feed.ts'), 'utf8');
    const constants = await readFile(path.join(root, 'src/services/torob/constants.ts'), 'utf8');

    expect.soft(source).toContain('getTorobLegacyProducts');
    expect.soft(source).toContain('NextResponse.json(result.products');
    expect.soft(source).toContain('readLegacyPostParams');
    expect.soft(source).toContain('postV3Products');
    expect.soft(source).toContain('max_pages');
    expect.soft(media).toContain("export { GET } from '@/app/api/media/[id]/route'");
    expect.soft(feed).toContain('image_link');
    expect.soft(feed).toContain('image_links');
    expect.soft(feed).toContain('TOROB_MEDIA_PATH_PREFIX');
    expect.soft(feed).toContain('guarantee');
    expect.soft(feed).toContain('product_id');
    expect.soft(feed).toContain('stock_quantity');
    expect.soft(feed).toContain('slugFromTorobProductUrl');
    expect.soft(feed).toContain('getTorobProductPageUrl');
    expect.soft(feed).toContain('`/product/${encodeURIComponent(slug)}`');
    expect.soft(feed).not.toContain('`/product/${encodeURIComponent(slug)}/`');
    expect.soft(feed).toContain('TOROB_PRODUCT_CRAWL_PARAM_VALUE');
    expect.soft(constants).toContain('Cache-Control');
    expect.soft(source).toContain("from '@/app/api/torob/v3/products/route'");
  });

  it('keeps Torob API v3 aligned with partner-shop requirements', async () => {
    const source = await readFile(
      path.join(root, 'src/app/api/torob/v3/products/route.ts'),
      'utf8',
    );
    const auth = await readFile(path.join(root, 'src/services/torob/auth.ts'), 'utf8');
    const feed = await readFile(path.join(root, 'src/services/torob/product-feed.ts'), 'utf8');
    const contract = await readFile(
      path.join(root, 'src/services/torob/product-feed-contract.ts'),
      'utf8',
    );
    const constants = await readFile(path.join(root, 'src/services/torob/constants.ts'), 'utf8');
    const officialAlias = await readFile(
      path.join(root, 'src/app/torob_api/v3/products/route.ts'),
      'utf8',
    );
    const publicCatalog = await readFile(
      path.join(root, 'src/app/torob/products/page.tsx'),
      'utf8',
    );
    const robots = await readFile(path.join(root, 'src/app/robots.ts'), 'utf8');

    expect.soft(auth).toContain("requiredClaims: ['aud', 'exp', 'nbf']");
    expect.soft(auth).toContain('tokenVersion !== TOROB_TOKEN_VERSION');
    expect.soft(auth).toContain('C-Torob-Token-Version');
    expect.soft(auth).toContain('x-forwarded-host');
    expect.soft(contract).toContain('date_updated_desc');
    expect.soft(contract).toContain('sort parameter is not provided');
    expect.soft(contract).toContain('product_id_desc');
    expect.soft(source).toContain('getTorobV3ProductsByProductIdCursor');
    expect.soft(feed).toContain("status: 'active'");
    expect.soft(feed).toContain('originalId');
    expect.soft(feed).toContain('next_cursor');
    expect.soft(constants).toContain('Cache-Control');
    expect
      .soft(officialAlias)
      .toContain("export { POST } from '@/app/api/torob/v3/products/route'");
    expect.soft(publicCatalog).toContain('getTorobV3ProductsByPage');
    expect.soft(publicCatalog).toContain('http://62.3.41.87/torob_api/v3/products');
    expect.soft(robots).toContain("'/torob/'");
  });

  it('keeps Torob action tracking endpoint aligned with tracking docs', async () => {
    const source = await readFile(path.join(root, 'src/app/api/torob/v1/actions/route.ts'), 'utf8');
    const publicAlias = await readFile(
      path.join(root, 'src/app/torob/v1/actions/route.ts'),
      'utf8',
    );

    expect.soft(source).toContain('timestamp_gt');
    expect.soft(source).toContain('validateTorobJwt');
    expect.soft(source).toContain('torobActionTrackingEnabled');
    expect.soft(source).toContain('limit is required and must be between 1 and 1000');
    expect.soft(publicAlias).toContain('export { GET, HEAD, OPTIONS }');
  });

  it('keeps Torob product webhook batching available for fast refreshes', async () => {
    const source = await readFile(path.join(root, 'src/services/torob/product-webhook.ts'), 'utf8');
    const constants = await readFile(path.join(root, 'src/services/torob/constants.ts'), 'utf8');
    const envPresets = await readFile(
      path.join(root, 'src/settings/site-config/env-presets.ts'),
      'utf8',
    );

    expect.soft(constants).toContain('https://api.torob.com/update/webhook/v1/');
    expect.soft(source).toContain('MAX_ITEMS_PER_REQUEST = 100');
    expect.soft(source).toContain('Authorization: `Bearer ${token}`');
    expect.soft(source).toContain('getTorobProductPageUrl');
    expect.soft(envPresets).toContain('TOROB_PRODUCT_WEBHOOK_TOKEN');
  });

  it('keeps product pages fast-readable for Torob crawler refreshes', async () => {
    const page = await readFile(
      path.join(root, 'src/app/(public)/product/[slug]/page.tsx'),
      'utf8',
    );
    const snapshot = await readFile(
      path.join(root, 'src/views/product/torob-snapshot.tsx'),
      'utf8',
    );
    const dataLoader = await readFile(path.join(root, 'src/views/product/data.ts'), 'utf8');

    expect.soft(page).toContain('TOROB_CRAWLER_RE');
    expect.soft(page).toContain('TorobProductSnapshot');
    expect.soft(page).toContain('loadProductMetadata');
    expect.soft(page).toContain("requestHeaders.get('user-agent')");
    expect.soft(page).not.toContain("previewParam === '1'");
    expect.soft(snapshot).toContain('data-torob-product-snapshot');
    expect.soft(snapshot).toContain('data-torob-price');
    expect.soft(snapshot).toContain('data-torob-availability');
    expect.soft(snapshot).toContain('fetchPriority="high"');
    expect.soft(snapshot).toContain('loadTorobProductSnapshot');
    expect.soft(snapshot).not.toContain('@mui/material');
    expect.soft(snapshot).not.toContain('loadProductDetail');
    expect.soft(dataLoader).toContain('loadTorobProductSnapshot');
    expect.soft(dataLoader).toContain('loadProductMetadata');
    expect.soft(dataLoader).toContain('cache(loadProductDetailUncached)');
  });

  it('keeps home mobile CLS mitigations in place', async () => {
    const home = await readFile(path.join(root, 'src/views/home/index.tsx'), 'utf8');
    const banner = await readFile(
      path.join(root, 'src/layout/components/instagram-banner.tsx'),
      'utf8',
    );
    const page = await readFile(path.join(root, 'src/app/(public)/page.tsx'), 'utf8');
    const mobileHeader = await readFile(
      path.join(root, 'src/layout/core/mobile-header.tsx'),
      'utf8',
    );
    const layout = await readFile(path.join(root, 'src/layout/index.tsx'), 'utf8');
    const desktopHeader = await readFile(
      path.join(root, 'src/layout/core/desktop-header.tsx'),
      'utf8',
    );

    // Every LazyMount still reserves space so the deferred section cannot shift
    // the page when it mounts; the figures moved with the new section cards, so
    // the guard is on the reservation existing rather than on its exact value.
    expect.soft(home).toContain('LazyMount minHeight=');
    expect.soft(home).toContain('showWelcome');
    // Skeletons carry the same card chrome as the real section, so the reserved
    // box matches what lands in it.
    expect.soft(home).toContain('surfaceCardSx');
    // The hero carousel hydrates from SSR slides (no duplicate /api/slides fetch)
    // and the server component preloads the exact mobile LCP URL the client
    // <img> requests, so the slider stays CLS/LCP-safe.
    expect.soft(banner).toContain('InstagramBannerCarousel');
    expect.soft(banner).toContain('initialSlides');
    expect.soft(banner).toContain('ReactDOM.preload(`/api/media/${mobileId}?type=mobile&w=414`');
    const bannerView = await readFile(
      path.join(
        root,
        'src/layout/components/instagram-banner.client.instagram-banner-carousel-view.tsx',
      ),
      'utf8',
    );
    expect.soft(bannerView).toContain('HOME_BANNER_FRAME_SX');
    expect.soft(bannerView).toContain('minHeight: { xs: 140');
    const bannerController = await readFile(
      path.join(
        root,
        'src/layout/components/instagram-banner.client.instagram-banner-carousel-controller.ts',
      ),
      'utf8',
    );
    expect.soft(bannerController).toContain('revalidateOnMount: hasInitial ? false : undefined');
    expect.soft(bannerController).toContain('w=414');
    expect.soft(page).toContain('resolvedSearchParams.offer');
    // The shell must reserve exactly the header's own height at every breakpoint,
    // otherwise the header swaps in after hydration and pushes the page down.
    //
    // The heights now come from `theme/shell-tokens` instead of being written out
    // three times. That is what keeps them in step: the desktop header grew to two
    // rows during the shell redesign, and duplicated literals would have left the
    // layout reserving the old single-row height.
    expect
      .soft(layout)
      .toContain('minHeight: { xs: SHELL_HEADER_MOBILE, lg: SHELL_HEADER_DESKTOP_TOTAL }');
    expect.soft(mobileHeader).toContain('height: SHELL_HEADER_MOBILE');
    expect.soft(mobileHeader).toContain('minHeight: SHELL_HEADER_MOBILE');
    expect.soft(desktopHeader).toContain('SHELL_HEADER_Z_INDEX');

    // The reserved offset must be the sum of the two desktop rows, or sticky
    // in-page chrome (PDP buy box, store filter rail) parks under the header.
    const shellTokens = await readFile(path.join(root, 'src/theme/shell-tokens.ts'), 'utf8');
    expect.soft(shellTokens).toContain('SHELL_HEADER_PRIMARY_ROW + SHELL_HEADER_NAV_ROW');
    expect.soft(shellTokens).toContain('lg: SHELL_HEADER_DESKTOP_TOTAL');
    // surface-tokens must not restate the height — it re-exports the shell's.
    const surfaceTokens = await readFile(path.join(root, 'src/theme/surface-tokens.ts'), 'utf8');
    expect.soft(surfaceTokens).toContain('SURFACE_HEADER_OFFSET = SHELL_HEADER_OFFSET');
  });

  it('never downloads oversized images for `fill` thumbnails (responsive sizes)', async () => {
    const image = await readFile(path.join(root, 'src/components/image/index.tsx'), 'utf8');
    // A `fill` image with no explicit `sizes` gets a modest responsive default so
    // Next.js doesn't generate a 100vw srcset (a 1920px file for a tiny thumbnail).
    expect.soft(image).toContain('const fillSizes =');
    expect.soft(image).toContain('props.fill && !(imageProps as { sizes?: string }).sizes');
    // The default is applied BEFORE the {...imageProps} spread so an explicit
    // caller `sizes` still wins.
    expect.soft(image).toMatch(/sizes=\{fillSizes\}\s*\n\s*\{\.\.\.imageProps\}/);

    // PLP category tiles use the reference's fixed 73px / 160px geometry instead
    // of falling back to a wasteful 100vw source set.
    const circles = await readFile(
      path.join(root, 'src/views/store/components/StoreCategoryCircles.tsx'),
      'utf8',
    );
    expect(circles).toContain('(max-width: 575px) 124px, (max-width: 1023px) 108px, 146px');
    expect(circles).toContain('size={{ xs: 124, sm: 108, lg: 146 }}');
  });

  it('aborts AI batches early on a provider credit/auth (402/401) error', async () => {
    const proxy = await readFile(path.join(root, 'src/utils/ai-proxy.ts'), 'utf8');
    // The proxy exposes a non-transient credit/auth classifier (402/401).
    expect.soft(proxy).toContain('export function isAiCreditError');
    expect.soft(proxy).toContain('status === 402 || status === 401');

    const engine = await readFile(path.join(root, 'src/services/seo/seoEngine.ts'), 'utf8');
    expect.soft(engine).toContain("import { isAiCreditError } from '@/utils/ai-proxy'");
    // Every per-entity AI loop must break out on a credit error instead of turning
    // one account-level problem into N junk "failed" tasks + N 402 log lines.
    // (runSeoBatch, body suggestions, FAQ suggestions, occasion + opportunity landings.)
    const breakers = engine.split('if (isAiCreditError(error)) {').length - 1;
    expect(breakers).toBe(5);
  });

  it('detects cross-page duplicate metadata behind the gated, read-only API', async () => {
    const engine = await readFile(path.join(root, 'src/services/seo/seoEngine.ts'), 'utf8');
    // The detector exists, excludes noindexed pages, and normalises before comparing.
    expect.soft(engine).toContain('export async function findDuplicateMetadata');
    expect.soft(engine).toContain('function normaliseMeta');
    expect.soft(engine).toContain('if (e.current.noindex) continue;');
    // It must not reference the un-imported SeoEntityType (the bug that broke tsc) —
    // the file's convention is SeoEntity['type'].
    expect.soft(engine).not.toContain('SeoEntityType');
    expect.soft(engine).toContain("type: SeoEntity['type'];");

    // The API route is permission-gated and read-only (GET only).
    const route = await readFile(
      path.join(root, 'src/app/api/admin/seo/duplicates/route.ts'),
      'utf8',
    );
    expect.soft(route).toContain("requirePermission(req, 'catalog:publish')");
    expect.soft(route).toContain('findDuplicateMetadata');
    expect.soft(route).not.toContain('export async function POST');
  });

  it('keeps AI landing pages behind the shared governed publisher with cover images', async () => {
    const engine = await readFile(path.join(root, 'src/services/seo/seoEngine.ts'), 'utf8');
    // Both landing generators must funnel through the single publisher (no duplicate create logic).
    expect.soft(engine).toContain('async function publishLandingPage');
    expect(engine.match(/publishLandingPage\(/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
    // Publishing is governed by one env switch that both generators read, so the
    // policy can never diverge between the occasion and opportunity paths.
    expect.soft(engine).toContain("SEO_LANDING_AUTOPUBLISH !== 'false'");
    expect
      .soft(engine)
      .toContain("status: context.suggested || !LANDING_AUTOPUBLISH ? 'draft' : 'published'");
    expect.soft(engine).toContain('export async function applyLandingSuggestion');
    expect.soft(engine).toContain('auditLandingDraft');
    // Cover image is generated best-effort and attached to the page SEO.
    expect.soft(engine).toContain('generateSeoCoverImage');
    expect.soft(engine).toContain('seo.ogImageId = cover.mediaId');
  });

  it('keeps SEO cover-image generation best-effort (never throws, no key → null)', async () => {
    expect(await exists('src/services/seo/seoImage.ts')).toBe(true);
    const image = await readFile(path.join(root, 'src/services/seo/seoImage.ts'), 'utf8');
    expect.soft(image).toContain('if (!clean || !process.env.OPENAI_API_KEY) return null;');
    expect.soft(image).toContain('images.generate');
    // Failures are swallowed so the engine keeps publishing text-only pages.
    expect.soft(image).toContain('return null;');
    expect.soft(image).toContain('catch (error)');
  });

  it('pulls Google Search Console across multiple time windows', async () => {
    const sc = await readFile(path.join(root, 'src/services/seo/searchConsole.ts'), 'utf8');
    expect.soft(sc).toContain('DEFAULT_GSC_WINDOWS');
    // Short + long ranges so the engine sees recency and breadth.
    expect.soft(sc).toContain("label: 'd3'");
    expect.soft(sc).toContain("label: 'd90'");
    // Per-range data is stored and the engine boosts fresh momentum.
    expect.soft(sc).toContain('windows: windowsField');
    expect.soft(sc).toContain('Recency momentum');
    // Model carries the per-window sub-document.
    const model = await readFile(path.join(root, 'src/models/seo/SeoSearchMetric.ts'), 'utf8');
    expect.soft(model).toContain('windows:');
  });

  it('runs full automation detached so it cannot 504 on the proxy timeout', async () => {
    const route = await readFile(
      path.join(root, 'src/app/api/admin/seo/automation/route.ts'),
      'utf8',
    );
    // The full pass is launched fire-and-forget and returns 202, not awaited inline.
    expect.soft(route).toContain('void runFullAutomation()');
    expect.soft(route).toContain('status: 202');
    // A GET exposes the run status for polling.
    expect.soft(route).toContain('export async function GET');
    expect.soft(route).toContain('__seoFullRun');
    // The panel polls instead of waiting on one long request.
    const dataHook = await readFile(
      path.join(root, 'src/app/admin/seo/hooks/useSeoAdminData.ts'),
      'utf8',
    );
    expect.soft(dataHook).toContain('runFullAutomation');
  });

  it('splits AI providers: DeepSeek renders, GPT only searches the web', async () => {
    // All SEO text generation pins DeepSeek.
    const seoLlm = await readFile(path.join(root, 'src/services/seo/seoLlm.ts'), 'utf8');
    expect(seoLlm.match(/provider: 'deepseek'/g)?.length ?? 0).toBeGreaterThanOrEqual(5);
    const assistant = await readFile(
      path.join(root, 'src/app/api/admin/seo/assistant/route.ts'),
      'utf8',
    );
    // The assistant is not pinned: it follows the admin assistant group setting so
    // it can be switched off or moved to a local model without touching the
    // engine's own generation, which stays on DeepSeek above.
    expect.soft(assistant).toContain('loadAssistantAiProvider');
    expect.soft(assistant).toContain('assistantAiDisabledError');
    // Internet search is GPT-only via the OpenAI Responses API web_search tool.
    expect(await exists('src/services/seo/webSearch.ts')).toBe(true);
    const search = await readFile(path.join(root, 'src/services/seo/webSearch.ts'), 'utf8');
    expect.soft(search).toContain('api.openai.com/v1/responses');
    expect.soft(search).toContain("type: 'web_search'");
    expect.soft(search).toContain('OPENAI_API_KEY');
    // The assistant exposes it as a bounded action.
    expect.soft(assistant).toContain('intelligentWebSearch');
    expect.soft(assistant).toContain("'web_search'");
  });

  it('feeds real Core Web Vitals into the SEO engine and dashboard', async () => {
    expect(await exists('src/services/seo/webVitals.ts')).toBe(true);
    const wv = await readFile(path.join(root, 'src/services/seo/webVitals.ts'), 'utf8');
    // Reads the RUM data the site already collects (no new collection).
    expect.soft(wv).toContain("source: 'web-vitals'");
    expect.soft(wv).toContain('export async function loadWebVitalsSignals');
    // Engine folds the vitals priority into page selection.
    const seoEngineSrc = await readFile(path.join(root, 'src/services/seo/seoEngine.ts'), 'utf8');
    expect.soft(seoEngineSrc).toContain('loadWebVitalsSignals');
    // Dashboard surfaces slow pages.
    expect(await exists('src/app/api/admin/seo/web-vitals/route.ts')).toBe(true);
    const vitalsView = await readFile(
      path.join(root, 'src/app/admin/seo/seo-admin-view.tsx'),
      'utf8',
    );
    expect.soft(vitalsView).toContain('WebVitalsPanel');
  });

  it('self-heals: the engine acts on its own health findings, audited and bounded', async () => {
    const engine = await readFile(path.join(root, 'src/services/seo/seoEngine.ts'), 'utf8');
    expect.soft(engine).toContain('export async function runSeoSelfHealing');
    // Only acts when health is degraded; runs a repair batch + pushes index backlog.
    expect.soft(engine).toContain('if (!health.reasons.length) return { health, actions }');
    expect.soft(engine).toContain('runSeoBatch(');
    expect.soft(engine).toContain('requestIndexing(slugs');
    // Both the cron and the manual automation run it.
    const cron = await readFile(path.join(root, 'src/app/api/sync/seo/run/route.ts'), 'utf8');
    expect.soft(cron).toContain('runSeoSelfHealing');
    const automation = await readFile(
      path.join(root, 'src/app/api/admin/seo/automation/route.ts'),
      'utf8',
    );
    expect.soft(automation).toContain('runSeoSelfHealing');
  });

  it('parses API responses defensively so an HTML error page never crashes the panel', async () => {
    const helper = await readFile(path.join(root, 'src/utils/axios-request.ts'), 'utf8');
    // A shared safeJson helper exists and short-circuits HTML bodies.
    expect.soft(helper).toContain('export async function safeJson');
    expect.soft(helper).toContain("trimmed.startsWith('<')");
    // The SEO admin view uses it instead of raw .json() (the source of the crash).
    const dataHook = await readFile(
      path.join(root, 'src/app/admin/seo/hooks/useSeoAdminData.ts'),
      'utf8',
    );
    expect.soft(dataHook).toContain('safeJson');
    expect.soft(dataHook).not.toContain('.then((r) => r.json())');
    expect.soft(dataHook).not.toContain('await res.json()');
  });

  it('exposes a conversational SEO assistant gated and audited like other SEO routes', async () => {
    expect(await exists('src/app/api/admin/seo/assistant/route.ts')).toBe(true);
    const route = await readFile(
      path.join(root, 'src/app/api/admin/seo/assistant/route.ts'),
      'utf8',
    );
    // Same permission as the rest of the SEO admin surface.
    expect.soft(route).toContain("requirePermission(req, 'catalog:publish')");
    // Plan is whitelisted to known actions; unknown → answer_only.
    expect.soft(route).toContain('allowedActions');
    expect.soft(route).toContain("'answer_only'");
    // State-changing actions are audited.
    expect.soft(route).toContain('MUTATING_ACTIONS');
    expect.soft(route).toContain('seo-assistant');
    // The admin view wires the chat panel and refreshes after a mutating action.
    const view = await readFile(path.join(root, 'src/app/admin/seo/seo-admin-view.tsx'), 'utf8');
    expect.soft(view).toContain('SeoAssistantPanel');
    const assistantView = await readFile(
      path.join(root, 'src/app/admin/seo/components/SeoAssistantPanel.tsx'),
      'utf8',
    );
    expect.soft(assistantView).toContain('/api/admin/seo/assistant');
  });

  it('feeds real Google demand back into the trend engine', async () => {
    const sc = await readFile(path.join(root, 'src/services/seo/searchConsole.ts'), 'utf8');
    // Aggregates measured demand from stored GSC query data.
    expect.soft(sc).toContain('export async function loadDemandQueries');
    const trend = await readFile(path.join(root, 'src/services/seo/trendEngine.ts'), 'utf8');
    // A GSC-backed provider mines that demand and is always registered — it costs
    // nothing, so unlike the model-backed providers it runs even with SEO AI off.
    expect.soft(trend).toContain('gscTrendProvider');
    expect.soft(trend).toContain('loadDemandQueries');
    expect.soft(trend).toContain('const providers: TrendProvider[] = [gscTrendProvider]');
    // The paid providers are behind the SEO AI master switch.
    expect.soft(trend).toContain('if (aiEnabled) providers.push(deepseekTrendProvider)');
    // The keyword model accepts the new measured source.
    const model = await readFile(path.join(root, 'src/models/seo/SeoKeyword.ts'), 'utf8');
    expect.soft(model).toContain("'gsc'");
  });

  it('closes the indexing loop: repaired/error pages are resubmitted and re-inspected', async () => {
    const engine = await readFile(path.join(root, 'src/services/seo/seoEngine.ts'), 'utf8');
    // Error-state pages (Google-flagged) are recrawled after repair, not just not-indexed ones.
    expect.soft(engine).toContain("signal?.indexState === 'error'");
    expect.soft(engine).toContain('requestIndexing(repairedNotIndexed');
    // Newly published landings are pushed to Google immediately.
    expect.soft(engine).toContain('requestIndexing([`/page/${slug}`]');
    // The inspection candidate set includes error pages so the fix is confirmed.
    const sc = await readFile(path.join(root, 'src/services/seo/searchConsole.ts'), 'utf8');
    expect
      .soft(sc)
      .toContain("'unknown', 'crawled_not_indexed', 'discovered_not_indexed', 'error'");
  });

  it('never duplicates the brand in the page title or ships an over-length title/description', async () => {
    const generator = await readFile(
      path.join(root, 'src/services/seo/metadataGenerator.ts'),
      'utf8',
    );
    const home = await readFile(path.join(root, 'src/app/(public)/page.tsx'), 'utf8');

    // Titles/descriptions are length-clamped at the boundary so a verbose DB
    // override can't ship past Google's truncation point.
    expect.soft(generator).toContain('function clampText');
    expect.soft(generator).toContain('clampText(rawTitle, titleBudget)');
    expect.soft(generator).toContain('clampText(rawDescription, DESC_MAX)');
    // A title that already carries the brand is emitted absolute so the root
    // "%s | {brand}" template doesn't append the brand a second time.
    expect.soft(generator).toContain('function titleContainsBrand');
    expect.soft(generator).toContain('{ absolute: title }');
    // A templated (non-absolute) title reserves room for the " | {brand}" suffix so
    // the *rendered* title stays within budget — not just the stored part.
    expect.soft(generator).toContain('titleIsAbsolute');
    expect.soft(generator).toContain('TITLE_MAX - ` | ${brand}`.length');
    // The homepage owns an absolute title, so the root template cannot append the
    // brand again. The brand is resolved from the active site's settings rather
    // than being tied to one deployment.
    expect.soft(home).toContain('title: { absolute: homepageTitle }');
    expect.soft(home).toContain('const storeName = await resolveStoreName()');
    expect.soft(home).toContain('`${storeName} | کیف، کفش، پوشاک و عطر`');
  });

  it('keeps the metadata clamp budgets aligned with the SEO audit thresholds', async () => {
    const audit = await readFile(path.join(root, 'src/services/seo/seoAudit.ts'), 'utf8');
    const generator = await readFile(
      path.join(root, 'src/services/seo/metadataGenerator.ts'),
      'utf8',
    );
    // seoAudit is the source of truth (TITLE_MAX 60 / DESC_MAX 160); the generator
    // clamps to the same numbers, so the audit and the shipped HTML never disagree.
    expect.soft(audit).toContain('export const TITLE_MAX = 60;');
    expect.soft(audit).toContain('export const DESC_MAX = 160;');
    expect.soft(generator).toContain('const TITLE_MAX = 60;');
    expect.soft(generator).toContain('const DESC_MAX = 160;');
  });

  it('generates engine titles that fit once the layout appends the brand', async () => {
    const llm = await readFile(path.join(root, 'src/services/seo/seoLlm.ts'), 'utf8');
    // The brand-aware budget helper exists and reserves room for the " | {brand}" suffix.
    expect.soft(llm).toContain('export function effectiveTitleMax');
    // All three title generators clamp against the reserved budget, not the raw TITLE_MAX.
    const budgetUses = llm.split('const titleMax = effectiveTitleMax(brand);').length - 1;
    expect(budgetUses).toBe(3);
    const clampUses =
      llm.split("clip(stripTrailingBrand(String(parsed.title ?? ''), brand), titleMax)").length - 1;
    expect(clampUses).toBe(3);
    // None of them clamp a title against the bare TITLE_MAX any more (that ignored the suffix).
    expect.soft(llm).not.toContain('brand), TITLE_MAX)');
  });

  it('leaves the 24/7 SEO cadence to the worker instead of running timers in the app', async () => {
    const instr = await readFile(path.join(root, 'src/instrumentation-node.ts'), 'utf8');
    // The app used to schedule its own light/hourly/daily SEO passes from Node
    // instrumentation. Those passes now live in the standalone worker's
    // scheduler (`seo-light` hourly, `seo-heavy` daily, both in the `ai` lane so
    // a slow heavy pass cannot starve the light one) and run there 24/7. The
    // app's half of the contract is that it never grows a background scheduler
    // again: no timers and no engine calls at boot.
    expect.soft(instr).not.toContain('setInterval(');
    expect.soft(instr).not.toContain('__seoWorkerTickInterval');
    expect.soft(instr).not.toContain('__seoInFlight');
    expect.soft(instr).not.toContain('runSeo(');
    // The on-demand entry point the worker and admins call is still there.
    const route = await readFile(path.join(root, 'src/app/api/sync/seo/run/route.ts'), 'utf8');
    expect.soft(route).toContain('runSeoBatch');
  });
});
