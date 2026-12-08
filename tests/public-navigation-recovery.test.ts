import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('public navigation recovery paths', () => {
  it('keeps outlet, search, and wishlist flows free of dead ends', async () => {
    const [outlet, search, wishlist] = await Promise.all([
      readFile('src/app/(public)/outlet/page.tsx', 'utf8'),
      readFile('src/views/search/index.tsx', 'utf8'),
      readFile('src/views/wishlist/index.tsx', 'utf8'),
    ]);

    expect(outlet).toContain('href="/store"');
    expect(outlet).toContain('مشاهده همه محصولات');

    expect(search).not.toContain("window.scrollTo({ top: 0, behavior: 'smooth' })");
    expect(search).toContain('id="search-results-start"');
    expect(search).toContain('onPageChange={handlePageChange}');

    expect(wishlist).toContain('finally');
    expect(wishlist).toContain('setLoading(false)');
    expect(wishlist).toContain('تلاش دوباره');
    expect(wishlist).toContain('دریافت علاقه‌مندی‌ها انجام نشد');
  });

  it('offers recovery in compare, orders, and filtered blog views', async () => {
    const [compare, orders, blog, blogGrid] = await Promise.all([
      readFile('src/views/compare/index.tsx', 'utf8'),
      readFile('src/views/orders/index.orders-view-view.tsx', 'utf8'),
      readFile('src/views/blog/index.tsx', 'utf8'),
      readFile('src/views/blog/components/post-grid.tsx', 'utf8'),
    ]);

    expect(compare).toContain('دریافت اطلاعات کالاهای مقایسه‌شده انجام نشد');
    expect(compare).toContain('setReloadKey');
    expect(orders).toContain('reloadOrders()');
    expect(orders).toContain('تلاش دوباره');
    expect(blog).toContain("? '/blog' : undefined");
    expect(blogGrid).toContain('مشاهده همه مقالات');
  });

  it('keeps auth and social entry points actionable and clean', async () => {
    const [auth, authController, authView, social] = await Promise.all([
      readFile('src/app/(public)/auth/page.tsx', 'utf8'),
      readFile('src/app/(public)/auth/AuthPageClient.auth-page-client-controller.ts', 'utf8'),
      readFile('src/app/(public)/auth/AuthPageClient.auth-page-client-view.tsx', 'utf8'),
      readFile('src/app/(public)/social/page.tsx', 'utf8'),
    ]);

    expect(auth).toContain('<AuthPageClient />');
    expect(auth).not.toContain('<AuthPageClient />;');
    expect(authController).not.toContain("from './AuthPageClient'");
    expect(authView).not.toContain("from './AuthPageClient'");
    expect(authView).toContain("from './auth-page-otp'");
    expect(social).toContain('href="/"');
    expect(social).toContain('target="_blank"');
    expect(social).toContain('rel="noopener noreferrer"');
    expect(social).toContain('safeExternalUrl');
    expect(social).toContain("replace(/[^\\d+]/g, '')");
  });

  it('keeps review submission recoverable and connected to shopping', async () => {
    const review = await readFile('src/views/review/index.review-page-view.tsx', 'utf8');
    expect(review).toContain('onClick={() => void handleLoad()}');
    expect(review).toContain("submitting ? 'در حال ارسال...' : 'ارسال نظرات'");
    expect(review).toContain('href="/orders"');
    expect(review).toContain('href="/store"');
  });

  it('removes unavailable products from the compare capacity', async () => {
    const compare = await readFile('src/views/compare/index.tsx', 'utf8');
    expect(compare).toContain('const cleanedIds = ids.filter');
    expect(compare).toContain("window.dispatchEvent(new Event('compare-products:changed'))");
    expect(compare).toContain('response.status >= 500');
  });
});
