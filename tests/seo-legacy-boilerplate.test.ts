import { describe, expect, it } from 'vitest';
import { hasLegacyBoilerplate } from '@/services/seo/seoEngine';

describe('hasLegacyBoilerplate', () => {
  it('flags copy carrying the old prompt clichés', () => {
    const old =
      'این کفش زنانه با طراحی ساده و شیک، انتخابی ایده‌آل برای استفاده روزانه است. ' +
      'با وزن سبک ۵۳۰ گرم، راحتی شما را در طول روز تضمین می‌کند.';
    expect(hasLegacyBoilerplate(old)).toBe(true);
  });

  it('does not flag clean copy without the clichés', () => {
    const clean =
      'کفش زنانه روزمره با رویه بافت کشسان و زیره انعطاف‌پذیر. ' +
      'در سایزهای ۳۷ تا ۴۰ و رنگ خاکستری عرضه می‌شود.';
    expect(hasLegacyBoilerplate(clean)).toBe(false);
  });

  it('returns false for empty/undefined content', () => {
    expect(hasLegacyBoilerplate(undefined)).toBe(false);
    expect(hasLegacyBoilerplate('')).toBe(false);
  });
});
