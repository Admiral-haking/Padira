import { describe, expect, it } from 'vitest';
import { auditSeo, TITLE_MIN, TITLE_MAX, DESC_MIN, DESC_MAX } from '@/services/seo/seoAudit';

// Build a string of an exact length so we can hit the in-range / out-of-range bands.
const str = (len: number) => 'x'.repeat(len);

describe('auditSeo', () => {
  it('scores an empty snapshot 0 and reports every missing piece', () => {
    const { score, issues } = auditSeo({});
    expect(score).toBe(0);
    expect(issues.length).toBe(4); // no title, no description, no JSON-LD, no canonical
  });

  it('gives a fully-optimised snapshot 100', () => {
    const { score, issues } = auditSeo({
      title: str(TITLE_MIN + 5),
      description: str(DESC_MIN + 5),
      canonical: 'https://example.com/x',
      jsonLd: { '@type': 'Product' },
    });
    expect(score).toBe(100);
    expect(issues).toHaveLength(0);
  });

  it('awards presence but not the range bonus for a too-short title', () => {
    const { score, issues } = auditSeo({ title: str(TITLE_MIN - 1) });
    // title present (+25) but below min → no +10; nothing else set.
    expect(score).toBe(25);
    expect(issues.some((i) => i.includes('عنوان'))).toBe(true);
  });

  it('penalises an over-long description past the max', () => {
    const long = auditSeo({ description: str(DESC_MAX + 20) });
    expect(long.score).toBe(25); // present, but out of range
    expect(long.issues.some((i) => i.includes('توضیحات'))).toBe(true);
  });

  it('credits structured data when the page renders its own', () => {
    const without = auditSeo({ title: str(TITLE_MIN + 1) });
    const withSd = auditSeo({ title: str(TITLE_MIN + 1) }, { structuredDataRendered: true });
    expect(withSd.score).toBe(without.score + 20);
  });

  it('checks product structured data quality when JSON-LD is available', () => {
    const weak = auditSeo(
      {
        title: str(TITLE_MIN + 1),
        jsonLd: { '@type': 'Product', name: 'x' },
      },
      { structuredDataKind: 'product' },
    );
    expect(weak.issues.some((issue) => issue.includes('Product'))).toBe(true);

    const strong = auditSeo(
      {
        title: str(TITLE_MIN + 1),
        jsonLd: { '@type': 'Product', name: 'x', image: ['https://example.com/x.jpg'], offers: {} },
      },
      { structuredDataKind: 'product' },
    );
    expect(strong.score).toBe(55);
  });

  it('checks blog structured data author and publisher when JSON-LD is available', () => {
    const weak = auditSeo(
      {
        title: str(TITLE_MIN + 1),
        jsonLd: { '@type': 'BlogPosting', headline: 'x' },
      },
      { structuredDataKind: 'blog' },
    );
    expect(weak.issues.some((issue) => issue.includes('BlogPosting'))).toBe(true);

    const strong = auditSeo(
      {
        title: str(TITLE_MIN + 1),
        jsonLd: { '@type': 'BlogPosting', headline: 'x', author: {}, publisher: {} },
      },
      { structuredDataKind: 'blog' },
    );
    expect(strong.score).toBe(55);
  });

  it('never exceeds 100 even with everything maxed', () => {
    const { score } = auditSeo(
      {
        title: str(TITLE_MAX),
        description: str(DESC_MAX),
        canonical: 'https://example.com',
        jsonLd: {},
      },
      { structuredDataRendered: true },
    );
    expect(score).toBeLessThanOrEqual(100);
  });
});
