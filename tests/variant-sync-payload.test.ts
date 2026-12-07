import { describe, expect, it, vi, beforeEach } from 'vitest';
import { Types } from 'mongoose';

const updateOneMock = vi.fn();
const findMock = vi.fn();

vi.mock('@/models/inventory/VariantSyncPayload', () => ({
  VariantSyncPayloadModel: { updateOne: updateOneMock, find: findMock },
}));

const { recordVariantSyncOutbound, getVariantSyncPayloads } =
  await import('@/services/sync/variant-sync-payload');

const VARIANT_ID = '6a5ad22a71b05a83fe9dc29f';

function findResult(rows: unknown[]) {
  return {
    sort: vi.fn().mockReturnValue({
      lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(rows) }),
    }),
  };
}

describe('variant sync payload log', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateOneMock.mockReturnValue({ exec: vi.fn().mockResolvedValue({}) });
  });

  it('upserts one record per variant/service/vendor and counts a success', async () => {
    await recordVariantSyncOutbound({
      variantId: VARIANT_ID,
      service: 'dgk',
      vendorId: 'dgk-main',
      barcode: '001',
      stock: 7,
      siteQuantity: 9,
      status: 'succeeded',
    });

    const [filter, update, options] = updateOneMock.mock.calls[0];
    expect(filter).toEqual({
      variantId: new Types.ObjectId(VARIANT_ID),
      service: 'dgk',
      vendorId: 'dgk-main',
    });
    expect(options).toEqual({ upsert: true });
    expect(update.$inc).toEqual({});
    expect(update.$set.lastOutbound).toMatchObject({
      stock: 7,
      siteQuantity: 9,
      status: 'pending',
    });
    // The channel-specific value and the site value are stored separately: that
    // difference is the whole point of the before/after comparison.
    expect(update.$set.lastOutbound.error).toBeUndefined();
    expect(update.$set.lastSuccessAt).toBeUndefined();
    expect(update.$set.verificationStatus).toBe('pending');
    expect(update.$set.operationState).toBe('confirmed');
  });

  it('keeps confirmed provider acceptance pending until read-back matches', async () => {
    await recordVariantSyncOutbound({
      variantId: VARIANT_ID,
      service: 'dgk',
      vendorId: 'dgk-main',
      stock: 7,
      observedStock: 7,
      status: 'succeeded',
    });

    const [, update] = updateOneMock.mock.calls[0];
    expect(update.$set.verificationStatus).toBe('verified');
    expect(update.$set.operationState).toBe('verified');
  });

  it('stores a truncated error and counts a failure', async () => {
    await recordVariantSyncOutbound({
      variantId: VARIANT_ID,
      service: 'bsl',
      vendorId: 'bsl-main',
      stock: 3,
      status: 'failed',
      error: 'x'.repeat(900),
    });

    const [, update] = updateOneMock.mock.calls[0];
    expect(update.$inc).toEqual({ failureCount: 1 });
    expect(update.$set.lastOutbound.error).toHaveLength(500);
    expect(update.$set.lastFailureAt).toBeInstanceOf(Date);
  });

  it('stores an unverified provider response as pending without counting success or failure', async () => {
    await recordVariantSyncOutbound({
      variantId: VARIANT_ID,
      service: 'snp',
      vendorId: 'snp-main',
      stock: 2,
      status: 'failed',
      operationState: 'pending_confirmation',
      error: 'timeout',
    });

    const [, update] = updateOneMock.mock.calls[0];
    expect(update.$inc).toEqual({});
    expect(update.$set.verificationStatus).toBe('pending');
    expect(update.$set.lastOutbound.status).toBe('pending');
    expect(update.$set.lastOutbound.error).toBeUndefined();
    expect(update.$set.lastFailureAt).toBeUndefined();
  });

  it('preserves a partial transfer as partial instead of reporting success', async () => {
    await recordVariantSyncOutbound({
      variantId: VARIANT_ID,
      service: 'dgk',
      vendorId: 'dgk-main',
      status: 'failed',
      operationState: 'partial',
      error: 'one variant verified; one failed',
    });

    const [, update] = updateOneMock.mock.calls[0];
    expect(update.$inc).toEqual({});
    expect(update.$set.verificationStatus).toBe('partial');
    expect(update.$set.operationState).toBe('partial');
    expect(update.$set.lastOutbound.status).toBe('pending');
  });

  it('ignores a write with an unusable variant id or vendor', async () => {
    await recordVariantSyncOutbound({
      variantId: 'not-an-id',
      service: 'snp',
      vendorId: 'snp-main',
      status: 'succeeded',
    });
    await recordVariantSyncOutbound({
      variantId: VARIANT_ID,
      service: 'snp',
      vendorId: '',
      status: 'succeeded',
    });

    expect(updateOneMock).not.toHaveBeenCalled();
  });

  it('serializes stored rows with ISO timestamps', async () => {
    findMock.mockReturnValue(
      findResult([
        {
          service: 'dgk',
          vendorId: 'dgk-main',
          barcode: '001',
          lastOutbound: {
            at: new Date('2026-07-27T10:00:00Z'),
            stock: 4,
            siteQuantity: 9,
            status: 'succeeded',
          },
          lastSuccessAt: new Date('2026-07-27T10:00:00Z'),
          successCount: 2,
          failureCount: 1,
        },
      ]),
    );

    const rows = await getVariantSyncPayloads(VARIANT_ID);

    expect(rows).toHaveLength(1);
    expect(rows[0].lastOutbound?.at).toBe('2026-07-27T10:00:00.000Z');
    expect(rows[0].lastOutbound?.stock).toBe(4);
    expect(rows[0].lastOutbound?.siteQuantity).toBe(9);
    expect(rows[0].successCount).toBe(2);
  });

  it('returns nothing for an invalid variant id instead of querying', async () => {
    await expect(getVariantSyncPayloads('nope')).resolves.toEqual([]);
    expect(findMock).not.toHaveBeenCalled();
  });
});
