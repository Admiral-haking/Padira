import { describe, expect, it } from 'vitest';
import { generateSlugFromTitle, sanitizeSlug } from '@/services/catalog/product-slug';

describe('product slug utilities', () => {
  it('transliterates Persian titles into stable URL-safe slugs', () => {
    expect(generateSlugFromTitle('کفش روزمره مردانه مدل ۳۵۰')).toBe('kfsh-rvzmrh-mrdanh-mdl-350');
  });

  it('normalizes punctuation and repeated separators', () => {
    expect(sanitizeSlug('  Men / Shoes — New  ')).toBe('men-shoes-new');
  });

  it('converts Persian and Arabic digits in an existing slug', () => {
    expect(sanitizeSlug('کفش-۳۵۰-٠١')).toBe('kfsh-350-01');
  });

  it('uses the title when an AI slug is empty', () => {
    expect(sanitizeSlug('   ', 'کیف زنانه مشکی')).toBe('kyf-znanh-mshky');
  });

  it('uses a deterministic fallback for too-short values', () => {
    expect(sanitizeSlug('x', 'Running Shoes')).toBe('running-shoes');
    expect(generateSlugFromTitle('x')).toMatch(/^product-[a-z0-9]+$/);
  });

  it('removes leading and trailing separators', () => {
    expect(sanitizeSlug('---hello---')).toBe('hello');
  });

  it('keeps valid ASCII slugs lowercase', () => {
    expect(sanitizeSlug('Summer-SHOES-2026')).toBe('summer-shoes-2026');
  });

  it('limits sanitized slugs to 100 characters', () => {
    const longSlug = `${'a'.repeat(120)}!`;
    expect(sanitizeSlug(longSlug)).toHaveLength(100);
  });

  it('falls back when a slug contains only unsupported characters', () => {
    expect(sanitizeSlug('👟👞', 'Men Shoes')).toBe('men-shoes');
  });

  it('returns a usable fallback when both slug and title are empty', () => {
    expect(sanitizeSlug('', '')).toBe('product');
  });
});
