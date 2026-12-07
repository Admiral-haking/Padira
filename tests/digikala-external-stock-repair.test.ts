import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  enabled: vi.fn(),
  log: vi.fn(),
}));

vi.mock('@/services/digikala/veriant-update', () => ({
  updateDgkVariantStockById: mocks.update,
}));

vi.mock('@/services/settings/settingsService', () => ({
  isExternalMarketplaceStockAutoRestoreEnabled: mocks.enabled,
}));

vi.mock('@/observability/error-log', () => ({
  logErrorLater: mocks.log,
}));

import { repairDgkExternalStockNow } from '@/services/digikala/external-stock-repair';

describe('Digikala external stock repair', () => {
  beforeEach(() => {
    mocks.update.mockReset();
    mocks.enabled.mockReset();
    mocks.log.mockReset();
    mocks.enabled.mockResolvedValue(true);
  });

  it('repairs the listing immediately and requires a verified updater result', async () => {
    mocks.update.mockResolvedValue({ ok: true, stock: 16, observedStock: 16 });

    await expect(
      repairDgkExternalStockNow(
        {
          vendorId: 'vendor-1',
          dgkVariantId: 123,
          expectedSellerStock: 16,
        },
        { explicitOperatorAction: true },
      ),
    ).resolves.toMatchObject({ status: 'succeeded', appliedStock: 16, attempts: 1 });

    expect(mocks.update).toHaveBeenCalledWith('vendor-1', 123, 16);
    expect(mocks.log).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'marketplace.inventory.external-change.repair' }),
    );
  });

  it('never repairs an external change without an explicit operator action', async () => {
    await expect(
      repairDgkExternalStockNow({
        vendorId: 'vendor-1',
        dgkVariantId: 123,
        expectedSellerStock: 16,
      }),
    ).resolves.toMatchObject({ status: 'disabled', attempts: 0 });

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('does not call Digikala when automatic external-stock repair is disabled', async () => {
    mocks.enabled.mockResolvedValue(false);

    await expect(
      repairDgkExternalStockNow({
        vendorId: 'vendor-1',
        dgkVariantId: 123,
        expectedSellerStock: 16,
      }),
    ).resolves.toEqual({ status: 'disabled', attempts: 0, appliedStock: 16 });

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('retries transient upstream failures before reporting a failed repair', async () => {
    mocks.update
      .mockRejectedValueOnce(Object.assign(new Error('upstream timeout'), { status: 503 }))
      .mockResolvedValueOnce({ ok: true, stock: 16, observedStock: 16 });

    await expect(
      repairDgkExternalStockNow(
        {
          vendorId: 'vendor-1',
          dgkVariantId: 123,
          expectedSellerStock: 16,
        },
        { retryDelayMs: 0, explicitOperatorAction: true },
      ),
    ).resolves.toMatchObject({ status: 'succeeded', appliedStock: 16, attempts: 2 });

    expect(mocks.update).toHaveBeenCalledTimes(2);
  });

  it('does not retry a non-transient validation failure', async () => {
    mocks.update.mockRejectedValue(Object.assign(new Error('validation failed'), { status: 400 }));

    await expect(
      repairDgkExternalStockNow(
        {
          vendorId: 'vendor-1',
          dgkVariantId: 123,
          expectedSellerStock: 16,
        },
        { retryDelayMs: 0, explicitOperatorAction: true },
      ),
    ).resolves.toMatchObject({ status: 'failed', attempts: 1, appliedStock: 16 });

    expect(mocks.update).toHaveBeenCalledTimes(1);
  });

  it('blocks automatic repair when the mapping or stock snapshot is not trustworthy', async () => {
    await expect(
      repairDgkExternalStockNow({
        vendorId: 'vendor-1',
        dgkVariantId: 123,
        expectedSellerStock: 16,
        mappingVerified: false,
        siteStockSnapshot: 16,
        observedMarketplaceStock: 1,
      }),
    ).resolves.toMatchObject({ status: 'blocked', attempts: 0 });

    expect(mocks.update).not.toHaveBeenCalled();
  });
});
