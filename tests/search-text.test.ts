import { describe, expect, it } from 'vitest';
import {
  buildFlexibleSearchRegex,
  includesNormalizedSearch,
  normalizeSearchText,
} from '@/utils/text';

describe('search text normalization', () => {
  it('collapses extra spaces and invisible separators', () => {
    expect(normalizeSearchText('  کفش\u200c   ورزشی  ')).toBe('کفش ورزشی');
    expect(includesNormalizedSearch('کفش ورزشی مردانه', ' کفش   ورزشی ')).toBe(true);
  });

  it('normalizes Arabic/Persian characters and digits', () => {
    expect(normalizeSearchText('كیف مدل ۱۲٣')).toBe('کیف مدل 123');
    expect(includesNormalizedSearch('کیف مدل 123', 'كیف مدل ۱۲۳')).toBe(true);
  });

  it('builds a regex that tolerates repeated spaces between terms', () => {
    const regex = buildFlexibleSearchRegex('کفش   ورزشی');
    expect(regex?.test('کفش ورزشی')).toBe(true);
    expect(regex?.test('کفش     ورزشی')).toBe(true);
  });

  it('escapes literal backslashes without emitting unsupported PCRE escapes', () => {
    const regex = buildFlexibleSearchRegex(String.raw`\F \u1234`);
    expect(regex?.source).toContain(String.raw`\x5cf`);
    expect(regex?.source).toContain(String.raw`\x5cu1234`);
    expect(regex?.test(String.raw`\F \u1234`)).toBe(true);
  });

  it('returns no regex for empty or whitespace-only input', () => {
    expect(buildFlexibleSearchRegex('')).toBeNull();
    expect(buildFlexibleSearchRegex('   ')).toBeNull();
    expect(includesNormalizedSearch('هر متن', '')).toBe(true);
  });

  it('normalizes punctuation and Arabic variants consistently', () => {
    expect(normalizeSearchText('آبی‌-کاربنی')).toBe('ابی-کاربنی');
    expect(includesNormalizedSearch('کرم آبرسان کامان', 'كِرِم  آبرسان')).toBe(true);
  });

  it('does not treat regex metacharacters as wildcards', () => {
    const regex = buildFlexibleSearchRegex('کفش (قرمز)');
    expect(regex?.test('کفش (قرمز)')).toBe(true);
    expect(regex?.test('کفش قرمز')).toBe(false);
  });
});
