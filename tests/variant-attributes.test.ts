import { describe, expect, it } from 'vitest';
import {
  attributeLabel,
  attributePriority,
  attributeText,
} from '@/views/admin/catalog/variants/variant-attributes';
import { buildVariantFilterParams } from '@/views/admin/catalog/variants/variant-filter-params';
import { validateBulkDiscount } from '@/views/admin/catalog/variants/variants-bulk-payload';

describe('variant attribute utilities', () => {
  it('normalizes nested values and keeps the display order', () => {
    expect(attributeText([{ name: 'M' }, { value: 'آبی' }])).toBe('M، آبی');
    expect(attributeLabel('size')).toBe('سایز');
    expect(attributePriority.color).toBeLessThan(attributePriority.size);
  });

  it('serializes only meaningful filter selections and localized ranges', () => {
    const params = new URLSearchParams(
      buildVariantFilterParams(
        {
          active: ['true'],
          stock: [],
          discount: [],
          stockMismatch: ['true'],
          connection: ['dgk', 'snp'],
        },
        { price: { min: '۱٬۰۰۰', max: '' }, discount: { min: '', max: '۲۰' } },
        'updated-desc',
      ),
    );

    expect(params.get('active')).toBe('true');
    expect(params.get('stockMismatch')).toBe('true');
    expect(params.get('connection')).toBe('dgk,snp');
    expect(params.get('priceMin')).toBe('1000');
    expect(params.get('discountMax')).toBe('20');
    expect(params.get('stock')).toBeNull();
  });

  it('validates marketplace discount dates and prevents clearing marketplace discounts', () => {
    expect(validateBulkDiscount({ targets: ['dgk'], percent: 10, startsAt: '', endsAt: '' })).toBe(
      'برای تخفیف دیجی‌کالا، تاریخ شروع و پایان را انتخاب کنید',
    );
    expect(
      validateBulkDiscount({
        targets: ['dgk'],
        percent: 0,
        startsAt: '2026-01-01',
        endsAt: '2026-01-02',
      }),
    ).toBe('پاک‌کردن تخفیف فقط برای سایت انجام می‌شود؛ مقصد مارکت‌پلیس را جدا کنید');
    expect(validateBulkDiscount({ targets: ['site'], percent: 0 })).toBeNull();
  });
});
