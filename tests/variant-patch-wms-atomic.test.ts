import mongoose, { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const productModel = {
  findOne: vi.fn(),
  findOneAndUpdate: vi.fn(),
};
const setUnmanagedVariantBaseQuantity = vi.fn();

vi.mock('@/models/catalog/Product', () => ({ default: productModel }));
vi.mock('@/services/inventory/unmanaged-variant-stock', () => ({
  setUnmanagedVariantBaseQuantity,
}));
vi.mock('@/services/sync/service-stock', () => ({
  syncLinkedVariantToServices: vi.fn(),
  syncLinkedVariantActivationToServices: vi.fn(),
}));
vi.mock('@/services/holoo/stock-limit', () => ({
  getHolooStockLimitConfig: vi.fn().mockResolvedValue({ source: 'site' }),
  getHolooStockLimitsForBarcodes: vi.fn().mockResolvedValue(new Map()),
  assertHolooStockLimit: vi.fn(),
}));
vi.mock('@/services/notifications/stockNotificationService', () => ({
  notifyProductRestocked: vi.fn(),
  notifyProductPriceDropped: vi.fn(),
}));
vi.mock('@/services/catalog/priceHistoryService', () => ({ recordPriceSnapshot: vi.fn() }));
vi.mock('@/services/catalog/productService', () => ({ effectiveUnitPrice: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));

describe('variant active+quantity patch atomicity', () => {
  const variantId = new Types.ObjectId('507f1f77bcf86cd799439011');
  const session = {
    withTransaction: vi.fn(async (work: () => Promise<unknown>) => work()),
    endSession: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    session.withTransaction.mockImplementation(async (work: () => Promise<unknown>) => work());
    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as any);
  });

  it('writes ordinary fields and the guarded base quantity in one shared transaction', async () => {
    const currentProduct = {
      _id: new Types.ObjectId('507f1f77bcf86cd799439010'),
      title: 'Product',
      slug: 'product',
      variants: [
        {
          _id: variantId,
          active: true,
          barcode: 'BAR-1',
          inventory: {
            trackingUnit: 'unit',
            baseQuantity: 10,
            quantity: 10,
            reservations: {},
          },
        },
      ],
    };
    productModel.findOne.mockReturnValue({ lean: vi.fn().mockResolvedValue(currentProduct) });
    productModel.findOneAndUpdate.mockResolvedValue({
      ...currentProduct,
      variants: [{ ...currentProduct.variants[0], active: false }],
    });
    setUnmanagedVariantBaseQuantity.mockRejectedValue(
      new Error('این واریانت توسط WMS مدیریت می‌شود'),
    );

    const { patchVariant } = await import('@/services/catalog/variantsService');
    await expect(
      patchVariant({
        variantId,
        updates: { active: false, quantity: 5, stockChangeReason: 'cycle count correction' },
      }),
    ).rejects.toThrow('توسط WMS مدیریت می‌شود');

    expect(productModel.findOneAndUpdate).toHaveBeenCalledWith(
      { 'variants._id': variantId },
      { $set: { 'variants.$.active': false } },
      { new: true, runValidators: true, session },
    );
    expect(setUnmanagedVariantBaseQuantity).toHaveBeenCalledWith(variantId, 5, {
      session,
      reason: 'admin:catalog-variant-patch:cycle count correction',
    });
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('rejects manual stock changes without a reason', async () => {
    const { patchVariant } = await import('@/services/catalog/variantsService');

    await expect(patchVariant({ variantId, updates: { quantity: 5 } })).rejects.toThrow(
      'ثبت دلیل الزامی است',
    );

    expect(productModel.findOne).not.toHaveBeenCalled();
    expect(setUnmanagedVariantBaseQuantity).not.toHaveBeenCalled();
  });

  it('removes an emptied barcode instead of storing a duplicate empty string', async () => {
    const currentProduct = {
      _id: new Types.ObjectId('507f1f77bcf86cd799439010'),
      title: 'Product',
      slug: 'product',
      variants: [
        {
          _id: variantId,
          active: true,
          barcode: 'BAR-1',
          inventory: { trackingUnit: 'unit', baseQuantity: 10, quantity: 10, reservations: {} },
        },
      ],
    };
    productModel.findOne.mockReturnValue({ lean: vi.fn().mockResolvedValue(currentProduct) });
    productModel.findOneAndUpdate.mockResolvedValue({
      ...currentProduct,
      variants: [{ ...currentProduct.variants[0], barcode: undefined }],
    });

    const { patchVariant } = await import('@/services/catalog/variantsService');
    const result = await patchVariant({ variantId, updates: { barcode: '  ' } });

    expect(productModel.findOneAndUpdate).toHaveBeenCalledWith(
      { 'variants._id': variantId },
      { $unset: { 'variants.$.barcode': 1 } },
      { new: true, runValidators: true },
    );
    expect(result.variant?.barcode).toBeUndefined();
  });
});
