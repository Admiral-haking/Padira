import { beforeEach, describe, expect, it, vi } from 'vitest';

const patch = vi.hoisted(() => vi.fn());

vi.mock('@/services/http/client', () => ({
  Get: vi.fn(),
  PATCH: patch,
}));
vi.mock('@/services/snapp/token', () => ({ snpGetToken: vi.fn().mockResolvedValue('token') }));

describe('Snapp product update response', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects a logical row failure even when HTTP transport succeeded', async () => {
    patch.mockResolvedValue({
      status: true,
      data: [{ d: 'p-1', sku: 'SKU-1', status: false, messages: ['کد کالا تکراری است'] }],
    });
    const { snpUpdateProducts } = await import('@/snapp/api');

    await expect(
      snpUpdateProducts('vendor', 'branch', {
        products: [{ sku: 'SKU-1', stock: 3, price: 1000 }],
      }),
    ).rejects.toThrow('snapp_product_update_rejected: SKU-1: کد کالا تکراری است');
  });

  it('returns a fully accepted response', async () => {
    const accepted = {
      status: true,
      data: [{ d: 'p-1', sku: 'SKU-1', status: true, messages: [] }],
    };
    patch.mockResolvedValue(accepted);
    const { snpUpdateProducts } = await import('@/snapp/api');

    await expect(
      snpUpdateProducts('vendor', 'branch', {
        products: [{ sku: 'SKU-1', stock: 3, price: 1000 }],
      }),
    ).resolves.toEqual(accepted);
  });
});
