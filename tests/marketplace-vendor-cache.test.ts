import { beforeEach, describe, expect, it, vi } from 'vitest';

const findOne = vi.hoisted(() => vi.fn());
const ensureVendorIndexes = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const updateOne = vi.hoisted(() => vi.fn().mockResolvedValue({ acknowledged: true }));

vi.mock('@/models/settings/vendor', () => ({
  default: { findOne, updateOne },
  ensureVendorIndexes,
}));

describe('vendor snapshot cache', () => {
  beforeEach(() => {
    findOne.mockReset();
    ensureVendorIndexes.mockClear();
    updateOne.mockClear();
  });

  it('coalesces repeated reads and does not inspect indexes on every catalogue request', async () => {
    findOne.mockReturnValue({ lean: () => Promise.resolve({ vendors: ['alma'] }) });
    const { getVendors, clearVendorCache } = await import('@/services/settings/vendorService');
    clearVendorCache();

    await Promise.all([
      getVendors('dgk', 'ghalb-dovom'),
      getVendors('dgk', 'ghalb-dovom'),
      getVendors('dgk', 'ghalb-dovom'),
    ]);

    expect(findOne).toHaveBeenCalledTimes(1);
    expect(ensureVendorIndexes).toHaveBeenCalledTimes(1);
  });

  it('invalidates the cached vendor snapshot after an explicit vendor update', async () => {
    findOne
      .mockReturnValueOnce({ lean: () => Promise.resolve({ vendors: ['old'] }) })
      .mockReturnValueOnce({ lean: () => Promise.resolve({ vendors: ['new'] }) });
    const { getVendors, setVendors, clearVendorCache } =
      await import('@/services/settings/vendorService');
    clearVendorCache();

    await expect(getVendors('dgk', 'ghalb-dovom')).resolves.toEqual(['old']);
    await setVendors('dgk', ['new'], 'ghalb-dovom');
    await expect(getVendors('dgk', 'ghalb-dovom')).resolves.toEqual(['new']);
    expect(updateOne).toHaveBeenCalledTimes(1);
    expect(findOne).toHaveBeenCalledTimes(2);
  });

  it('does not return an in-flight stale snapshot after an explicit vendor update', async () => {
    let releaseFirstRead!: (value: { vendors: string[] }) => void;
    const firstRead = new Promise<{ vendors: string[] }>((resolve) => {
      releaseFirstRead = resolve;
    });
    findOne
      .mockReturnValueOnce({ lean: () => firstRead })
      .mockReturnValueOnce({ lean: () => Promise.resolve({ vendors: ['new'] }) });

    const { getVendors, setVendors, clearVendorCache } =
      await import('@/services/settings/vendorService');
    clearVendorCache();

    const staleRead = getVendors('snapp', 'ghalb-dovom');
    await new Promise<void>((resolve) => setImmediate(resolve));

    await setVendors('snapp', ['new'], 'ghalb-dovom');
    releaseFirstRead({ vendors: ['old'] });

    await expect(getVendors('snapp', 'ghalb-dovom')).resolves.toEqual(['new']);
    await expect(staleRead).resolves.toEqual(['old']);
    expect(findOne).toHaveBeenCalledTimes(2);
  });

  it('bypasses an in-memory snapshot when a refresh read is requested', async () => {
    findOne
      .mockReturnValueOnce({ lean: () => Promise.resolve({ vendors: ['old'] }) })
      .mockReturnValueOnce({ lean: () => Promise.resolve({ vendors: ['new'] }) });
    const { getVendors, clearVendorCache } = await import('@/services/settings/vendorService');
    clearVendorCache();

    await expect(getVendors('snapp', 'ghalb-dovom')).resolves.toEqual(['old']);
    await expect(getVendors('snapp', 'ghalb-dovom', { fresh: true })).resolves.toEqual(['new']);
    expect(findOne).toHaveBeenCalledTimes(2);
  });
});
