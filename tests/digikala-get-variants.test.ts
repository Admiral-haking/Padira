import { describe, expect, it, vi } from 'vitest';

const openApi = vi.hoisted(() => vi.fn());

vi.mock('@/services/digikala/open-api', () => ({
  dgkOpenApiRequest: openApi,
}));

describe('Digikala variants reader', () => {
  it('uses the shared OpenAPI read boundary so seller reads are coalesced and rate limited', async () => {
    const payload = { status: 'success', data: { items: [], pager: { page: 2 } } };
    openApi.mockResolvedValue({ data: payload, status: 200, contentType: 'application/json' });

    const { dgkGetVariants } = await import('@/services/digikala/get-variants');
    await expect(dgkGetVariants('vendor-1', 2)).resolves.toEqual(payload.data);

    expect(openApi).toHaveBeenCalledWith({
      vendorId: 'vendor-1',
      method: 'GET',
      path: ['variants'],
      searchParams: expect.any(URLSearchParams),
    });
    const params = openApi.mock.calls[0][0].searchParams as URLSearchParams;
    expect(params.get('page')).toBe('2');
  });
});
