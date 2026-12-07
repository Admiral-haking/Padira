import { beforeEach, describe, expect, it, vi } from 'vitest';

const { patchMock, getMock, findMock, updateManyMock } = vi.hoisted(() => ({
  patchMock: vi.fn(),
  getMock: vi.fn(),
  findMock: vi.fn(),
  updateManyMock: vi.fn(),
}));

vi.mock('@/services/http/client', () => ({ Get: getMock, PATCH: patchMock }));
vi.mock('@/models/basalaam/variants', () => ({
  default: {
    find: findMock,
    updateMany: updateManyMock,
  },
}));
vi.mock('@/services/basalaam/auth', () => ({
  bslBearerHeader: vi.fn().mockResolvedValue({ headers: { authorization: 'test' }, vendor_id: 7 }),
}));
vi.mock('@/services/basalaam/discount', () => ({ bslCreateDiscount: vi.fn() }));
vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));

describe('Basalam stock adapter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findMock.mockResolvedValue([
      {
        bslProductId: 101,
        bslVariantId: 202,
      },
    ]);
    patchMock.mockResolvedValue([]);
    getMock.mockResolvedValue({ data: { id: 202, stock: 1 } });
    updateManyMock.mockResolvedValue({ matchedCount: 1 });
  });

  it('rejects fractional stock before calling Basalam', async () => {
    const { bslVariantUpdate } = await import('@/services/basalaam/updateVarinat');

    await expect(bslVariantUpdate('vendor-1', 'SKU-1', 1.999)).rejects.toThrow('fractional_stock');
    expect(patchMock).not.toHaveBeenCalled();
    expect(updateManyMock).not.toHaveBeenCalled();
  });

  it('reads Basalam variation stock from the singular variant response field', async () => {
    getMock.mockResolvedValue({
      id: 101,
      inventory: 0,
      variant: [{ id: 202, stock: 1, primary_price: 2500 }],
    });

    const { bslVariantUpdate } = await import('@/services/basalaam/updateVarinat');

    await expect(bslVariantUpdate('vendor-1', 'SKU-1', 1)).resolves.toEqual({
      observedStock: 1,
      observedPrice: undefined,
      readback: { verified: true },
    });
    expect(updateManyMock).toHaveBeenCalled();
  });

  it('reads variation stock when Basalam nests it under inventory.quantity', async () => {
    getMock.mockResolvedValue({
      id: 101,
      stock: 0,
      variants: [{ id: 202, inventory: { quantity: 4 } }],
    });

    const { bslVariantUpdate } = await import('@/services/basalaam/updateVarinat');

    await expect(bslVariantUpdate('vendor-1', 'SKU-1', 4)).resolves.toMatchObject({
      observedStock: 4,
    });
  });

  it('does not treat a variation selling price as its primary price read-back', async () => {
    const { findBasalamPrice } = await import('@/services/basalaam/updateVarinat');

    expect(
      findBasalamPrice(
        {
          id: 101,
          primary_price: 599_500_000,
          variants: [{ id: 202, price: 515_400_000 }],
        },
        202,
      ),
    ).toBeUndefined();
  });
});
