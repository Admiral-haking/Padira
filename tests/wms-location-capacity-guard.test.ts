import { describe, expect, it, vi } from 'vitest';

const locationModel = { findOneAndUpdate: vi.fn() };
const balanceModel = { aggregate: vi.fn() };

vi.mock('@/models/wms/WmsLocation', () => ({ default: locationModel }));
vi.mock('@/models/wms/WmsInventoryBalance', () => ({ default: balanceModel }));
vi.mock('@/models/catalog/Product', () => ({ default: {} }));

function leanResult(value: unknown) {
  return { lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(value) }) };
}

describe('WMS active-location guard', () => {
  it('fails closed when a bin is missing or inactive', async () => {
    locationModel.findOneAndUpdate.mockReturnValue(leanResult(null));
    const { assertActiveWmsLocationCapacity } = await import('@/services/wms/inventoryEngine');

    await expect(assertActiveWmsLocationCapacity('MAIN', 'TYPO-01', 1, {} as any)).rejects.toThrow(
      'location_not_found_or_inactive',
    );
    expect(balanceModel.aggregate).not.toHaveBeenCalled();
  });
});
