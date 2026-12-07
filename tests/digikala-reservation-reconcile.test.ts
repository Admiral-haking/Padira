import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const aggregateMock = vi.fn();
const productFindMock = vi.fn();
const setReservationMock = vi.fn();
const syncLinkedMock = vi.fn();

vi.mock('@/models/digikala/variants', () => ({
  default: {
    aggregate: aggregateMock,
  },
  ensureDgkVariantIndexes: vi.fn(),
}));

vi.mock('@/models/catalog/Product', () => ({
  default: {
    find: productFindMock,
  },
}));

vi.mock('@/services/inventory/variant-inventory-state', () => ({
  setVariantDigikalaReservation: setReservationMock,
}));

vi.mock('@/services/sync/service-stock', () => ({
  syncLinkedVariantToServices: syncLinkedMock,
}));

describe('Digikala reservation reconciliation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sets the absolute multi-row hold once and pushes the recomputed sellable stock', async () => {
    const variantId = new Types.ObjectId('507f1f77bcf86cd799439011');
    aggregateMock.mockResolvedValue([{ _id: variantId, reservation: 12 }]);
    productFindMock
      .mockReturnValueOnce({
        lean: vi.fn().mockResolvedValue([
          {
            variants: [
              {
                _id: variantId,
                barcode: 'SKU-1',
                inventory: {
                  baseQuantity: 30,
                  quantity: 30,
                  reservations: { digikala: 0 },
                },
              },
            ],
          },
        ]),
      })
      .mockReturnValueOnce({
        lean: vi.fn().mockResolvedValue([
          {
            variants: [
              {
                _id: variantId,
                barcode: 'SKU-1',
                inventory: { quantity: 18 },
              },
            ],
          },
        ]),
      });
    setReservationMock.mockResolvedValue(18);
    syncLinkedMock.mockResolvedValue({ attempted: 2, succeeded: 2, failed: 0, errors: [] });

    const { reconcileDgkVariantReservations } = await import('@/services/digikala/sync-variants');
    const result = await reconcileDgkVariantReservations([String(variantId)]);

    expect(setReservationMock).toHaveBeenCalledWith(String(variantId), 12);
    expect(syncLinkedMock).toHaveBeenCalledWith(String(variantId), 'SKU-1', { stock: 18 });
    expect(result).toEqual({ checked: 1, changed: 1, pushed: 1, failed: 0 });
    expect(JSON.stringify(aggregateMock.mock.calls[0][0])).toContain('sellerReservation');
    expect(JSON.stringify(aggregateMock.mock.calls[0][0])).toContain('digikalaReservation');
  });

  it('counts shared Digikala holds once and sums independent seller holds', async () => {
    const { totalDgkRowReservations } = await import('@/services/digikala/sync-variants');

    expect(
      totalDgkRowReservations([
        { digikalaReservation: 5, sellerReservation: 2 },
        { digikalaReservation: 4, sellerReservation: 1 },
      ]),
    ).toBe(8);
    expect(
      totalDgkRowReservations([{ digikalaReservation: -5, sellerReservation: undefined }]),
    ).toBe(0);
    expect(
      totalDgkRowReservations([
        { digikalaReservation: 0.1, sellerReservation: 0.1 },
        { digikalaReservation: 0.1 },
      ]),
    ).toBe(0.2);
  });

  it('is idempotent when the site ledger already matches the aggregate', async () => {
    const variantId = new Types.ObjectId('507f1f77bcf86cd799439012');
    aggregateMock.mockResolvedValue([{ _id: variantId, reservation: 12 }]);
    productFindMock.mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue([
        {
          variants: [
            {
              _id: variantId,
              barcode: 'SKU-2',
              inventory: {
                baseQuantity: 30,
                quantity: 18,
                reservations: { digikala: 12 },
              },
            },
          ],
        },
      ]),
    });

    const { reconcileDgkVariantReservations } = await import('@/services/digikala/sync-variants');
    const result = await reconcileDgkVariantReservations([String(variantId)]);

    expect(setReservationMock).not.toHaveBeenCalled();
    expect(syncLinkedMock).not.toHaveBeenCalled();
    expect(result).toEqual({ checked: 1, changed: 0, pushed: 0, failed: 0 });
  });
});
