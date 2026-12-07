import { beforeEach, describe, expect, it, vi } from 'vitest';

const createSnappShopClient = vi.hoisted(() => vi.fn());
const createBasalamClient = vi.hoisted(() => vi.fn());
const createPersonalTokenAuth = vi.hoisted(() => vi.fn());
const snpGetToken = vi.hoisted(() => vi.fn());
const bslBearerHeader = vi.hoisted(() => vi.fn());

vi.mock('snappshop', () => ({ createSnappShopClient }));
vi.mock('basalam/node', () => ({ createBasalamClient, createPersonalTokenAuth }));
vi.mock('@/services/snapp/token', () => ({ snpGetToken }));
vi.mock('@/services/basalaam/auth', () => ({ bslBearerHeader }));

describe('marketplace SDK adapters', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createSnappShopClient.mockReturnValue({ products: {}, vendors: {}, orders: {} });
    createBasalamClient.mockReturnValue({ core: {}, transport: {} });
    createPersonalTokenAuth.mockReturnValue({ getAccessToken: vi.fn() });
  });

  it('builds the SnappShop client from the existing vendor-scoped credentials', async () => {
    snpGetToken.mockResolvedValue({
      Authorization: 'Bearer snapp-token',
      'User-Agent': 'snapp-client-code',
    });

    const { createSnappShopSdkClient } = await import('@/services/marketplace/sdk-clients');
    await createSnappShopSdkClient('site-vendor');

    expect(createSnappShopClient).toHaveBeenCalledWith({
      credentials: { token: 'snapp-token', clientCode: 'snapp-client-code' },
      baseUrl: 'https://apix.snappshop.ir/automation/v1',
      timeoutMs: 30_000,
      retry: { maxAttempts: 2, maxElapsedMs: 30_000, baseDelayMs: 1_000 },
    });
  });

  it('builds the Basalam client from the existing personal token without exposing it', async () => {
    bslBearerHeader.mockResolvedValue({
      headers: { Authorization: 'Bearer basalam-token' },
      vendor_id: 123,
    });

    const { createBasalamSdkClient } = await import('@/services/marketplace/sdk-clients');
    await createBasalamSdkClient('site-vendor');

    expect(createPersonalTokenAuth).toHaveBeenCalledWith({ accessToken: 'basalam-token' });
    expect(createBasalamClient).toHaveBeenCalledWith({
      auth: createPersonalTokenAuth.mock.results[0]?.value,
      baseUrl: 'https://openapi.basalam.com',
      timeoutMs: 30_000,
    });
  });

  it('uses the Digikala SDK schemas for canonical mutation validation', async () => {
    const { validateDigikalaSdkMutation } =
      await import('@/services/marketplace/digikala-sdk-contract');

    expect(
      validateDigikalaSdkMutation({
        method: 'PATCH',
        path: '/open-api/v1/variants/123/seller-stock',
        body: { seller_stock: 4 },
      }),
    ).toEqual({ valid: true, issues: [] });

    expect(
      validateDigikalaSdkMutation({
        method: 'PATCH',
        path: '/open-api/v1/variants/123/seller-stock',
        body: { seller_stock: -1 },
      }).valid,
    ).toBe(false);
  });
});
