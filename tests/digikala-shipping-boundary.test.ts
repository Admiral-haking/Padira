import { describe, expect, it, vi } from 'vitest';

const authedGet = vi.hoisted(() => vi.fn());
const trackerFind = vi.hoisted(() => vi.fn());
const trackerUpdateOne = vi.hoisted(() => vi.fn());

vi.mock('@/digikala/utils/authed-fetch', () => ({ dgkAuthedGet: authedGet }));
vi.mock('@/services/http/client', () => ({ Get: vi.fn() }));
vi.mock('@/digikala/utils/token', () => ({ forceDgkRefreshToken: vi.fn() }));
vi.mock('@/tracking', () => ({ TrackerModel: { find: trackerFind, updateOne: trackerUpdateOne } }));

describe('Digikala shipping reads', () => {
  it('uses the shared authenticated Open API boundary', async () => {
    const updateOne = vi.fn();
    trackerFind.mockResolvedValue([{ _id: 'tracking-1', orderId: 'dgk-123', items: [] }]);
    trackerUpdateOne.mockResolvedValue({});
    authedGet.mockResolvedValue({
      data: {
        shipment_type: 'seller',
        city_name: 'Tehran',
        state_name: 'Tehran',
        shipping_service_order_detail: { parcel_info: [] },
        rate_limit: { current: 0, max: 4, resetTime: {} },
      },
    });

    const { dgkSyncShippings } = await import('@/services/digikala/get-shipping');
    await dgkSyncShippings('vendor-1');

    expect(authedGet).toHaveBeenCalledWith(
      'vendor-1',
      'https://seller.digikala.com/open-api/v1/shipping-services/order/detail/123',
    );
  });
});
