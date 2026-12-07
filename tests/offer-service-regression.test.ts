import { beforeEach, describe, expect, it, vi } from 'vitest';

const offerModel = {
  findOne: vi.fn(),
  updateOne: vi.fn(),
};
const invoiceModel = {
  countDocuments: vi.fn(),
};
const redemptionModel = {
  findOne: vi.fn(),
  findOneAndUpdate: vi.fn(),
  updateOne: vi.fn(),
};

vi.mock('@/models/orders/Offer', () => ({
  OfferModel: offerModel,
}));

vi.mock('@/models/orders/Invoice', () => ({
  InvoiceModel: invoiceModel,
}));

vi.mock('@/models/orders/OfferRedemption', () => ({
  OfferRedemptionModel: redemptionModel,
}));

vi.mock('@/lib/mongo', () => ({
  supportsMongoTransactions: () => false,
}));

const objectId = (value: string) => ({
  toString: () => value,
});

describe('offer service regressions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invoiceModel.countDocuments.mockReturnValue({ exec: vi.fn().mockResolvedValue(0) });
    redemptionModel.findOne.mockReturnValue({ lean: vi.fn().mockResolvedValue(null) });
    redemptionModel.findOneAndUpdate.mockResolvedValue({ _id: 'redemption-1', count: 1 });
    redemptionModel.updateOne.mockResolvedValue({ modifiedCount: 1 });
    offerModel.updateOne.mockResolvedValue({ modifiedCount: 1 });
  });

  it('checks minimum spend against eligible scoped lines', async () => {
    const { validateForCart } = await import('@/services/orders/offerService');
    offerModel.findOne.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        _id: 'offer-1',
        code: 'SHOE',
        type: 'absolute',
        amount: 100_000,
        isActive: true,
        minOrderSubtotal: 500_000,
        allowedCategoryIds: [objectId('cat-shoes')],
        allowedProductTypeIds: [],
        allowedUserIds: [],
      }),
    });

    const result = await validateForCart({
      code: 'SHOE',
      subtotal: 2_000_000,
      lineItems: [
        { lineSubtotal: 100_000, categoryIds: ['cat-shoes'] },
        { lineSubtotal: 1_900_000, categoryIds: ['cat-other'] },
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.reason).toBe('min_subtotal');
    expect(result.eligibleSubtotal).toBe(100_000);
  });

  it('revalidates active status during redemption', async () => {
    const { redeemAtomic } = await import('@/services/orders/offerService');
    offerModel.findOne.mockResolvedValue({
      _id: 'offer-1',
      code: 'OFF',
      type: 'absolute',
      amount: 100_000,
      isActive: false,
      allowedUserIds: [],
      allowedCategoryIds: [],
      allowedProductTypeIds: [],
    });

    const result = await redeemAtomic({
      code: 'OFF',
      userId: '64f000000000000000000001',
      validation: { subtotal: 1_000_000, lineItems: [], now: new Date() },
    });

    expect(result).toEqual({ ok: false, reason: 'inactive' });
    expect(offerModel.updateOne).not.toHaveBeenCalled();
  });

  it('rejects zero-value discount codes at validation boundary', async () => {
    const { offerCreateSchema } = await import('@/orders/validation/offerSchemas');

    expect(() =>
      offerCreateSchema.parse({ code: 'ZERO-PERCENT', type: 'percentage', amount: 0 }),
    ).toThrow();
    expect(() =>
      offerCreateSchema.parse({ code: 'ZERO-AMOUNT', type: 'absolute', amount: 0 }),
    ).toThrow();
  });

  it('keeps offer PATCH validation based on the merged document', async () => {
    const fs = await import('node:fs/promises');
    const route = await fs.readFile('src/app/api/offers/[id]/route.ts', 'utf8');

    expect(route).toContain('const mergedParsed = offerUpdateSchema.parse(mergedForValidation)');
    expect(route).toContain(
      'const requestedKeys = new Set(Object.keys(json as Record<string, unknown>))',
    );
    expect(route).toContain(
      'Object.entries(mergedParsed).filter(([key]) => requestedKeys.has(key))',
    );
    expect(route).not.toContain('const parsed = offerUpdateSchema.parse(json)');
  });
});
