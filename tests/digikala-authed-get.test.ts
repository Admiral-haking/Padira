import { describe, expect, it, vi } from 'vitest';

const openApi = vi.hoisted(() => vi.fn());

vi.mock('@/services/digikala/open-api', () => ({ dgkOpenApiRequest: openApi }));
vi.mock('@/services/http/client', () => ({ Get: vi.fn() }));
vi.mock('@/digikala/utils/token', () => ({
  getDgkToken: vi.fn(),
  forceDgkRefreshToken: vi.fn(),
}));
vi.mock('@/digikala/utils/user-agent', () => ({ getDgkSelfTokenUserAgent: vi.fn() }));

describe('Digikala authenticated reads', () => {
  it('routes seller Open API reads through the shared rate-limited boundary', async () => {
    openApi.mockResolvedValue({ data: { items: [] }, status: 200 });
    const { dgkAuthedGet } = await import('@/digikala/utils/authed-fetch');

    await expect(
      dgkAuthedGet('vendor-1', 'https://seller.digikala.com/open-api/v1/variants?page=1&size=1'),
    ).resolves.toEqual({ items: [] });

    expect(openApi).toHaveBeenCalledWith({
      vendorId: 'vendor-1',
      method: 'GET',
      path: 'variants',
      searchParams: expect.any(URLSearchParams),
    });
  });
});
