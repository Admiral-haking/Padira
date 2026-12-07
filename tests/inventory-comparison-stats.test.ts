import { describe, expect, it } from 'vitest';

import { buildInventoryComparisonStatCards } from '@/views/admin/inventory-comparison/components/InventoryComparisonStatsGrid';

describe('inventory comparison stat cards', () => {
  it('builds the marketplace-aware card set from one stats contract', () => {
    const cards = buildInventoryComparisonStatCards(
      {
        total: 12,
        mismatch: 3,
        availabilityIssue: 2,
        fullyReserved: 1,
        criticalRisk: 1,
        warningRisk: 2,
        linked: 9,
        unlinked: 1,
        partial: 2,
        digikalaMismatch: 1,
        snappMismatch: 1,
        basalaamMismatch: 1,
      },
      'ghalb',
    );

    expect(cards.map((card) => card.label)).toEqual([
      'اختلاف موجودی دیجی‌کالا',
      'اختلاف موجودی اسنپ',
      'اختلاف موجودی باسلام',
      'کل تنوع‌ها',
      'خطای موجودی سایت',
      'ریسک بحرانی',
      'ریسک هشدار',
      'تماماً رزروشده',
      'متصل به سرویس',
      'بدون اتصال',
      'اتصال ناقص',
    ]);
    expect(cards[0]).toMatchObject({
      value: 1,
      colorKey: 'error',
      filter: { status: 'mismatch', service: 'digikala' },
    });
    expect(cards[1].filter).toEqual({ status: 'mismatch', service: 'snapp' });
    expect(cards[2].filter).toEqual({ status: 'mismatch', service: 'basalaam' });
  });

  it('keeps the general marketplace stats for the second site shape', () => {
    const cards = buildInventoryComparisonStatCards(
      {
        total: 4,
        mismatch: 1,
        availabilityIssue: 0,
        criticalRisk: 0,
        warningRisk: 1,
        linked: 3,
        unlinked: 1,
        partial: 0,
      },
      'saraye',
    );

    expect(cards.map((card) => card.label)).toEqual([
      'کل تنوع‌ها',
      'اختلاف با سرویس',
      'خطای موجودی سایت',
      'ریسک بحرانی',
      'ریسک هشدار',
      'تماماً رزروشده',
      'متصل به سرویس',
      'بدون اتصال',
      'اتصال ناقص',
    ]);
  });
});
