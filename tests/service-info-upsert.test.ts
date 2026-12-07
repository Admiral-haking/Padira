import { beforeEach, describe, expect, it, vi } from 'vitest';

const findOneAndUpdate = vi.hoisted(() => vi.fn());
const connectMongoose = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('@/lib/mongoose', () => ({ connectMongoose }));
vi.mock('@/models/settings/serviceInfo', () => ({
  default: { findOneAndUpdate },
}));

describe('service info persistence', () => {
  beforeEach(() => {
    findOneAndUpdate.mockReset().mockResolvedValue({ acknowledged: true });
    connectMongoose.mockClear();
  });

  it('upserts a credential atomically so concurrent registration cannot lose the token', async () => {
    const { setServiceInfo } = await import('@/services/settings/servicesService');

    await setServiceInfo('snapp', 'token', 'vendor-1', {
      token: 'token-value',
      client_code: 'client-code',
    });

    expect(findOneAndUpdate).toHaveBeenCalledWith(
      { service: 'snapp', id: 'token', vendorId: 'vendor-1' },
      { $set: { data: { token: 'token-value', client_code: 'client-code' } } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  });
});
