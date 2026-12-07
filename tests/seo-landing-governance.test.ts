import { describe, expect, it } from 'vitest';

import { auditLandingDraft } from '@/services/seo/seoEngine';

describe('auditLandingDraft', () => {
  it('accepts a sufficiently rich landing that covers the target phrase and keywords', () => {
    const landing = {
      title: 'خرید کفش پیاده روی زنانه برای تابستان',
      slug: 'summer-walking-shoes',
      description:
        'راهنمای انتخاب و خرید کفش پیاده روی زنانه برای تابستان با مدل‌های سبک و روزمره.',
      html: `
        <h2>خرید کفش پیاده روی زنانه برای تابستان</h2>
        <p>اگر برای تابستان دنبال کفش پیاده روی زنانه هستید، این صفحه مدل‌های سبک، روزمره و مناسب استفاده طولانی را جمع کرده است تا انتخاب سریع‌تر شود.</p>
        <p>در این مجموعه روی کفش تابستانی زنانه با رویه خنک، زیره نرم و فرم مناسب راه رفتن تمرکز شده تا برای استفاده شهری و خرید روزانه کاربردی باشد.</p>
        <p>برای مقایسه بهتر، ویژگی‌های مهم هر مدل مثل وزن نسبی، فرم رویه و نوع استفاده را کنار هم آورده‌ایم تا خرید کفش راحتی زنانه دقیق‌تر انجام شود.</p>
        <ul>
          <li>مدل‌های سبک برای پیاده روی روزانه</li>
          <li>کفش تابستانی زنانه با رویه خنک</li>
          <li>گزینه‌های مناسب خرید کفش راحتی زنانه</li>
        </ul>
      `,
    };
    const result = auditLandingDraft(landing, {
      primaryPhrase: 'کفش پیاده روی زنانه',
      keywords: ['کفش پیاده روی زنانه', 'کفش تابستانی زنانه', 'خرید کفش راحتی زنانه'],
    });
    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it('rejects thin or weakly targeted landing copy', () => {
    const landing = {
      title: 'پیشنهادهای تابستانی',
      slug: 'summer-picks',
      description: 'چند پیشنهاد برای فصل تابستان.',
      html: `
        <h2>پیشنهادهای تابستانی</h2>
        <p>این صفحه انتخابی ایده‌آل برای خرید شما است و راحتی و دوام را تضمین می‌کند.</p>
      `,
    };
    const result = auditLandingDraft(landing, {
      primaryPhrase: 'کفش پیاده روی زنانه',
      keywords: ['کفش پیاده روی زنانه', 'کفش تابستانی زنانه'],
    });
    expect(result.ok).toBe(false);
    expect(result.issues).toContain('thin_content');
    expect(result.issues).toContain('missing_primary_phrase');
    expect(result.issues).toContain('legacy_boilerplate');
  });
});
