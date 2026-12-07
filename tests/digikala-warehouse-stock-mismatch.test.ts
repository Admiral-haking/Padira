import { describe, expect, it } from 'vitest';
import { getStockMismatchDetails } from '@/views/admin/catalog/variants/variant-stock-mismatch';

describe('Digikala warehouse stock comparison', () => {
  it('does not flag seller stock plus warehouse stock as a mismatch', () => {
    const details = getStockMismatchDetails({
      _id: 'site-variant',
      sku: '83691600',
      barcode: '002-002848',
      price: { model: 'fixed', amount: 1995000, unitOfMeasure: 'unit' },
      inventory: {
        trackingUnit: 'unit',
        quantity: 1,
        baseQuantity: 1,
        reservations: { site: 0, digikala: 0, snapp: 0, basalaam: 0 },
        lowStockThreshold: 0,
      },
      dgk: [
        {
          _id: 'dgk-row',
          vendorId: 'پادیرا شاپ',
          dgkVariantId: 83691600,
          quantity: 1,
          warehouseStock: 1,
          sellerReservation: 0,
          digikalaReservation: 1,
          active: true,
          archived: false,
        },
      ],
      bsl: [],
      snp: [],
    } as any);

    expect(details).toEqual([]);
  });
});
