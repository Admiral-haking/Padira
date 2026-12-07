import { beforeEach, describe, expect, it, vi } from 'vitest';

const postMock = vi.fn();
const patchMock = vi.fn();
const dgkGetMock = vi.fn();

vi.mock('@/services/http/client', () => ({
  PATCH: patchMock,
  POST: postMock,
  GET: dgkGetMock,
}));
vi.mock('@/digikala/utils/token', () => ({ getDgkToken: vi.fn().mockResolvedValue('token-1') }));
vi.mock('@/digikala/utils/user-agent', () => ({
  getDgkSelfTokenHeaders: vi.fn().mockResolvedValue({
    Authorization: 'Bearer token-1',
    'User-Agent': 'DigikalaTrustedBot/SelfToken/vendor-1',
  }),
}));
vi.mock('@/models/digikala/variants', () => ({
  default: {
    find: vi.fn(),
    updateMany: vi.fn(),
  },
}));
vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));
vi.mock('@/services/digikala/open-api', () => ({ dgkOpenApiRequest: dgkGetMock }));

describe('Digikala smart discount adapter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    postMock.mockResolvedValue({ data: [{ success: true }] });
    patchMock.mockResolvedValue({
      data: {
        data: { selling_price: 1_100_000 },
        rate_limit: { current: 1, max: 10, resetTime: { date: new Date().toISOString() } },
      },
    });
    dgkGetMock.mockResolvedValue({
      data: { data: [{ variant_id: 12345, promotion_price: 2_200_000 }] },
    });
  });

  it('sends the official smart-discount payload shape', async () => {
    const { createDgkSmartDiscount } = await import('@/services/digikala/price-update');

    await createDgkSmartDiscount({
      vendorId: 'vendor-1',
      variantId: 12345,
      promotionPrice: 220_000,
      startedAt: '2026-07-20T11:00:00.000Z',
      endAt: '2026-07-25T20:29:00.000Z',
    });

    expect(postMock).toHaveBeenCalledWith(
      'https://seller.digikala.com/open-api/v1/pricing/smart-discount/variants',
      {
        data: [
          {
            variantId: 12345,
            promotionPrice: 2_200_000,
            limit: 1,
            orderLimit: 1,
            startedAt: '2026-07-20 14:30:00',
            endAt: '2026-07-25 23:59:00',
          },
        ],
      },
      {
        Authorization: 'Bearer token-1',
        'User-Agent': 'DigikalaTrustedBot/SelfToken/vendor-1',
      },
    );
  });

  it('rejects zero discount prices before calling Digikala', async () => {
    const { createDgkSmartDiscount } = await import('@/services/digikala/price-update');

    await expect(
      createDgkSmartDiscount({ vendorId: 'vendor-1', variantId: 12345, promotionPrice: 0 }),
    ).rejects.toThrow('قیمت تخفیف دیجی‌کالا باید بزرگ‌تر از صفر باشد');
    expect(postMock).not.toHaveBeenCalled();
  });

  it('accepts the wrapped response shape returned by the gateway', async () => {
    postMock.mockResolvedValueOnce({ data: { data: [{ success: true, id: 99 }] } });
    const { createDgkSmartDiscount } = await import('@/services/digikala/price-update');
    await expect(
      createDgkSmartDiscount({ vendorId: 'vendor-1', variantId: 12345, promotionPrice: 220_000 }),
    ).resolves.toBeTruthy();
  });

  it('accepts an empty success body when the active-discount read-back confirms it', async () => {
    postMock.mockResolvedValueOnce({ data: [] });
    const { createDgkSmartDiscount } = await import('@/services/digikala/price-update');
    await expect(
      createDgkSmartDiscount({ vendorId: 'vendor-1', variantId: 12345, promotionPrice: 220_000 }),
    ).resolves.toMatchObject({ ok: true, variantId: 12345 });
  });

  it('surfaces failures from object-map response envelopes', async () => {
    postMock.mockResolvedValueOnce({
      data: {
        '0': { id: 12345, success: false, message: 'درصد تخفیف نامعتبر است' },
        rate_limit: { current: 1, max: 10 },
      },
    });
    const { createDgkSmartDiscount } = await import('@/services/digikala/price-update');
    await expect(
      createDgkSmartDiscount({ vendorId: 'vendor-1', variantId: 12345, promotionPrice: 220_000 }),
    ).rejects.toThrow('درصد تخفیف نامعتبر است');
    expect(postMock).toHaveBeenCalledTimes(1);
  });

  it('blocks variants missing from Digikala smart-discount eligibility', async () => {
    dgkGetMock.mockResolvedValueOnce({ data: { data: [] } });
    const { createDgkSmartDiscount } = await import('@/services/digikala/price-update');
    await expect(
      createDgkSmartDiscount({ vendorId: 'vendor-1', variantId: 12345, promotionPrice: 220_000 }),
    ).rejects.toThrow('برای تخفیف هوشمند مجاز اعلام نکرده است');
    expect(postMock).not.toHaveBeenCalled();
  });

  it('does not treat the ordinary selling price as a promotion', async () => {
    dgkGetMock.mockResolvedValue({
      data: { data: [{ variant_id: 12345, promotion_price: null, price_sale: 2_200_000 }] },
    });
    const { createDgkSmartDiscount } = await import('@/services/digikala/price-update');
    await expect(
      createDgkSmartDiscount({ vendorId: 'vendor-1', variantId: 12345, promotionPrice: 220_000 }),
    ).rejects.toThrow('marketplace read-back mismatch');
  });

  it('reads the current credit increase percentage before changing selling price', async () => {
    dgkGetMock.mockResolvedValueOnce({
      data: {
        data: {
          id: 12345,
          credit_increase_percentage: 6.7,
          price_sale: 1_000_000,
          price_list: 1_200_000,
        },
      },
    });
    dgkGetMock.mockResolvedValue({ data: { data: { price_sale: 1_100_000 } } });
    const { updateDgkPriceById } = await import('@/services/digikala/price-update');

    await updateDgkPriceById('vendor-1', 12345, 110_000);

    expect(patchMock).toHaveBeenCalledWith(
      'https://seller.digikala.com/open-api/v1/variants/selling-price',
      {
        variant_id: 12345,
        selling_price: 1_100_000,
        credit_increase_percentage: 6.7,
      },
      {
        Authorization: 'Bearer token-1',
        'User-Agent': 'DigikalaTrustedBot/SelfToken/vendor-1',
      },
    );
  }, 20_000);
});
