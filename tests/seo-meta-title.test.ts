import { describe, expect, it } from 'vitest';

import { clip, stripTrailingBrand, effectiveTitleMax } from '@/services/seo/seoLlm';
import { TITLE_MAX, TITLE_MIN } from '@/services/seo/seoAudit';

const BRAND = 'پادیرا';

describe('clip', () => {
  it('leaves text within the limit untouched', () => {
    expect(clip('کیف چرم زنانه', 60)).toBe('کیف چرم زنانه');
  });

  it('trims surrounding whitespace', () => {
    expect(clip('  کیف چرم  ', 60)).toBe('کیف چرم');
  });

  it('breaks on a word boundary instead of mid-word when over the limit', () => {
    const text = 'کیف چرم زنانه مدل آرتمیس رنگ مشکی';
    const out = clip(text, 20);
    expect(out.length).toBeLessThanOrEqual(20);
    // Must not end mid-word: the clipped output is a prefix ending at a space.
    expect(text.startsWith(out)).toBe(true);
    expect(out.endsWith(' ')).toBe(false);
    expect(out).toBe('کیف چرم زنانه مدل');
  });

  it('falls back to a hard cut when there is no early space to break on', () => {
    const text = 'سوپرکالیفراجیلیستیکاکسپیالیدوشس';
    const out = clip(text, 10);
    expect(out.length).toBeLessThanOrEqual(10);
  });
});

describe('stripTrailingBrand', () => {
  it('removes a pipe-separated trailing brand', () => {
    expect(stripTrailingBrand('کیف چرم زنانه | پادیرا', BRAND)).toBe('کیف چرم زنانه');
  });

  it('removes a dash-separated trailing brand', () => {
    expect(stripTrailingBrand('کیف چرم زنانه - پادیرا', BRAND)).toBe('کیف چرم زنانه');
  });

  it('removes a bare trailing brand with no separator', () => {
    expect(stripTrailingBrand('کیف چرم زنانه پادیرا', BRAND)).toBe('کیف چرم زنانه');
  });

  it('matches a multi-word brand across ZWNJ vs space', () => {
    expect(stripTrailingBrand('کیف چرم زنانه | پادیرا‌شاپ', 'پادیرا شاپ')).toBe('کیف چرم زنانه');
  });

  it('returns empty when the title is only the brand', () => {
    expect(stripTrailingBrand('پادیرا', BRAND)).toBe('');
  });

  it('leaves a title without the brand untouched', () => {
    expect(stripTrailingBrand('کیف چرم زنانه', BRAND)).toBe('کیف چرم زنانه');
  });

  it('does not strip the brand from the middle of a title', () => {
    expect(stripTrailingBrand('پادیرا بهترین فروشگاه', BRAND)).toBe('پادیرا بهترین فروشگاه');
  });

  it('is a no-op when no brand is supplied', () => {
    expect(stripTrailingBrand('کیف چرم زنانه | پادیرا', undefined)).toBe('کیف چرم زنانه | پادیرا');
  });
});

describe('effectiveTitleMax', () => {
  it('returns the full TITLE_MAX when there is no brand to append', () => {
    expect(effectiveTitleMax(undefined)).toBe(TITLE_MAX);
  });

  it('reserves room for the " | {brand}" suffix the layout appends', () => {
    // suffix = " | پادیرا" = 10 chars → 60 - 10 = 50.
    expect(effectiveTitleMax(BRAND)).toBe(TITLE_MAX - ` | ${BRAND}`.length);
  });

  it('guarantees a stored title + suffix stays within the rendered TITLE_MAX', () => {
    const budget = effectiveTitleMax(BRAND);
    const rendered = budget + ` | ${BRAND}`.length;
    expect(rendered).toBeLessThanOrEqual(TITLE_MAX);
  });

  it('never collapses below TITLE_MIN even for an absurdly long brand', () => {
    const longBrand = 'ی'.repeat(200);
    expect(effectiveTitleMax(longBrand)).toBe(TITLE_MIN);
  });
});
