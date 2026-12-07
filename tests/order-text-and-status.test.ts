import { describe, expect, it } from 'vitest';
import { toPersianServiceLabel, toPersianStatusLabel } from '@/orders/constants/status-labels';
import { buildShippingCopyText } from '@/orders/utils/shippingText';

describe('order labels and shipping copy', () => {
  it('maps known order states and preserves unknown states', () => {
    expect(toPersianStatusLabel('CANCELED')).toBe('لغو شده');
    expect(toPersianStatusLabel('in_progress')).toBe('در حال آماده‌سازی');
    expect(toPersianStatusLabel('new-marketplace-state')).toBe('new-marketplace-state');
    expect(toPersianStatusLabel(null)).toBe('');
  });

  it('maps service aliases to the same Persian label', () => {
    expect(toPersianServiceLabel('dgk')).toBe('دیجی‌کالا');
    expect(toPersianServiceLabel('digikala')).toBe('دیجی‌کالا');
    expect(toPersianServiceLabel('snp')).toBe('اسنپ‌شاپ');
    expect(toPersianServiceLabel('website')).toBe('وب‌سایت');
    expect(toPersianServiceLabel('')).toBe('سایت');
  });

  it('combines one address with all order items and removes internal attributes', () => {
    const text = buildShippingCopyText({
      customerName: 'علی',
      customerPhone: '09120000000',
      state: 'تهران',
      city: 'تهران',
      postalCode: '1234567890',
      address: 'خیابان اصلی',
      items: [
        { title: 'کفش / weightGrams: 800', variantSummary: 'رنگ: مشکی', quantity: 2 },
        { title: 'شال', variantSummary: 'فری سایز', quantity: 1 },
      ],
    });

    expect(text).toContain('گیرنده: علی');
    expect(text).toContain('(کفش رنگ: مشکی 2 عدد، شال فری سایز 1 عدد)');
    expect(text).not.toContain('weightGrams');
    expect(text.match(/تهران/g)?.length).toBe(2);
  });

  it('does not print invalid quantities as NaN or negative counts', () => {
    const text = buildShippingCopyText({
      customerName: 'علی',
      items: [
        { title: 'کالا', quantity: Number.NaN },
        { title: 'کالای دوم', quantity: -1 },
        { title: 'کالای سوم', quantity: '2' },
      ],
    });

    expect(text).not.toContain('NaN');
    expect(text).not.toContain('-1 عدد');
    expect(text).toContain('کالای سوم 2 عدد');
  });
});
