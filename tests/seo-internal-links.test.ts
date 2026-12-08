import { describe, expect, it } from 'vitest';
import { sanitizeInternalLinks } from '@/services/seo/seoEngine';
import { buildFaqJsonLd } from '@/components/seo/faq-json-ld';

describe('sanitizeInternalLinks', () => {
  const allowed = new Set(['/store/electronics', '/product/foo']);

  it('keeps anchors whose href is in the allowlist', () => {
    const html = '<p>یک <a href="/product/foo">محصول</a> خوب</p>';
    expect(sanitizeInternalLinks(html, allowed)).toBe(
      '<p>یک <a href="/product/foo">محصول</a> خوب</p>',
    );
  });

  it('unwraps anchors to plain text when the href is not allowed', () => {
    const html = '<p>دیدن <a href="https://evil.com">اینجا</a></p>';
    expect(sanitizeInternalLinks(html, allowed)).toBe('<p>دیدن اینجا</p>');
  });

  it('strips extra attributes from a valid anchor', () => {
    const html = '<a href="/store/electronics" target="_blank" onclick="x()">برق</a>';
    expect(sanitizeInternalLinks(html, allowed)).toBe('<a href="/store/electronics">برق</a>');
  });

  it('handles multiple anchors independently', () => {
    const html = '<a href="/product/foo">a</a> و <a href="/product/bar">b</a>';
    expect(sanitizeInternalLinks(html, allowed)).toBe('<a href="/product/foo">a</a> و b');
  });

  it('leaves link-free html untouched', () => {
    const html = '<h2>عنوان</h2><p>متن بدون لینک</p>';
    expect(sanitizeInternalLinks(html, allowed)).toBe(html);
  });
});

describe('buildFaqJsonLd', () => {
  it('returns null when there are no valid items', () => {
    expect(buildFaqJsonLd([])).toBeNull();
    expect(buildFaqJsonLd([{ question: '  ', answer: '' }])).toBeNull();
    expect(buildFaqJsonLd(undefined)).toBeNull();
  });

  it('builds a FAQPage with Question/Answer nodes for valid items', () => {
    const data = buildFaqJsonLd([
      { question: 'گارانتی دارد؟', answer: 'بله، ۱۸ ماه.' },
      { question: '  ', answer: 'بی‌سوال' }, // dropped
    ]);
    expect(data).toMatchObject({
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'گارانتی دارد؟',
          acceptedAnswer: { '@type': 'Answer', text: 'بله، ۱۸ ماه.' },
        },
      ],
    });
  });
});

describe('public internal-link coverage', () => {
  it('keeps the baking-specials landing linked globally and discoverable in the sitemap', async () => {
    const fs = await import('node:fs/promises');
    const [footer, sitemap] = await Promise.all([
      fs.readFile('src/layout/core/footer.tsx', 'utf8'),
      fs.readFile('src/services/seo/sitemapRoutes.ts', 'utf8'),
    ]);

    expect(footer).toContain("{ label: 'فروش ویژه', href: '/outlet' }");
    expect(sitemap).toContain('url: `${baseUrl}/outlet`');
    expect(sitemap).toContain("priorityWithScore(0.75, scores, '/outlet')");
  });

  it('connects every categorised product back to real shopping listings', async () => {
    const fs = await import('node:fs/promises');
    const [productPage, shoppingLinks] = await Promise.all([
      fs.readFile('src/views/product/index.tsx', 'utf8'),
      fs.readFile('src/views/product/components/ProductShoppingLinks.tsx', 'utf8'),
    ]);

    expect(productPage).toContain('<ProductShoppingLinks product={product} />');
    expect(shoppingLinks).toContain('href="/store"');
    expect(shoppingLinks).toContain('href={`/store/${category.path}`}');
    expect(shoppingLinks).toContain('خرید ${category.name}');
  });
});
