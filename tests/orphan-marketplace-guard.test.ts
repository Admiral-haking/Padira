import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  dgk: [] as any[],
  snapp: [] as any[],
  basalaam: [] as any[],
  site: [] as any[],
}));
const updateDgkVariantStockById = vi.hoisted(() => vi.fn());
const snpSyncStock = vi.hoisted(() => vi.fn());
const bslVariantUpdate = vi.hoisted(() => vi.fn());

function marketplaceModel(key: 'dgk' | 'snapp' | 'basalaam') {
  return {
    find: vi.fn(() => ({
      lean: vi.fn().mockResolvedValue(state[key]),
    })),
  };
}

vi.mock('@/models/digikala/variants', () => ({ default: marketplaceModel('dgk') }));
vi.mock('@/models/snapp/variants', () => ({ default: marketplaceModel('snapp') }));
vi.mock('@/models/basalaam/variants', () => ({ default: marketplaceModel('basalaam') }));
vi.mock('@/models/catalog/Product', () => ({
  default: {
    aggregate: vi.fn(() => ({ exec: vi.fn().mockResolvedValue(state.site) })),
  },
}));
vi.mock('@/services/digikala/veriant-update', () => ({ updateDgkVariantStockById }));
vi.mock('@/services/snapp/sync-stock', () => ({ snpSyncStock }));
vi.mock('@/services/basalaam/updateVarinat', () => ({ bslVariantUpdate }));
vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));
vi.mock('@/services/notifications/admin-inventory-alert', () => ({
  notifyAdminInventoryAlertLater: vi.fn(),
}));

import {
  collectOrphanMarketplaceListings,
  enforceOrphanMarketplaceFailClosed,
  failCloseMarketplaceChannels,
} from '@/services/inventory/orphan-marketplace-guard';

describe('orphan marketplace fail-closed guard', () => {
  beforeEach(() => {
    state.dgk.length = 0;
    state.snapp.length = 0;
    state.basalaam.length = 0;
    state.site.length = 0;
    vi.clearAllMocks();
  });

  it('accepts only an existing explicit variant or a unique legacy barcode', async () => {
    const existingId = new Types.ObjectId();
    const missingId = new Types.ObjectId();
    state.site.push({ variantId: existingId, barcode: 'UNIQUE' });
    state.dgk.push(
      { _id: 'safe-id', variantId: existingId, barcode: 'UNIQUE', quantity: 2 },
      { _id: 'missing-id', variantId: missingId, barcode: 'UNIQUE', quantity: 2 },
    );
    state.snapp.push({ _id: 'legacy-safe', barcode: 'UNIQUE', quantity: 4 });

    const rows = await collectOrphanMarketplaceListings();

    expect(rows.map((row) => row._id)).toEqual(['missing-id']);
    expect(rows[0].reason).toBe('explicit_variant_missing_from_site');
  });

  it('observes positive orphan listings without mutating adapters by default', async () => {
    state.dgk.push({
      _id: 'dgk-1',
      vendorId: 'd-vendor',
      dgkVariantId: 101,
      barcode: 'DGK-ORPHAN',
      quantity: 3,
    });
    state.snapp.push({
      _id: 'snp-1',
      vendorId: 's-vendor',
      barcode: 'SNP-ORPHAN',
      quantity: 2,
    });
    state.basalaam.push({
      _id: 'bsl-1',
      vendorId: 'b-vendor',
      barcode: 'BSL-ORPHAN',
      quantity: 5,
    });

    const result = await enforceOrphanMarketplaceFailClosed();

    expect(result).toMatchObject({ found: 3, zeroed: 0, failed: 0, mutationMode: 'observe' });
    expect(updateDgkVariantStockById).not.toHaveBeenCalled();
    expect(snpSyncStock).not.toHaveBeenCalled();
    expect(bslVariantUpdate).not.toHaveBeenCalled();
  });

  it('zeros positive orphan listings only after explicit operator approval', async () => {
    state.dgk.push({
      _id: 'dgk-1',
      vendorId: 'd-vendor',
      dgkVariantId: 101,
      barcode: 'DGK-ORPHAN',
      quantity: 3,
    });

    const result = await enforceOrphanMarketplaceFailClosed({
      apply: true,
      explicitOperatorAction: true,
    });

    expect(result).toMatchObject({ found: 1, zeroed: 1, failed: 0, mutationMode: 'apply' });
    expect(updateDgkVariantStockById).toHaveBeenCalledWith('d-vendor', 101, 0);
  });

  it('treats duplicate site barcodes as unsafe instead of guessing', async () => {
    state.site.push(
      { variantId: new Types.ObjectId(), barcode: 'DUP' },
      { variantId: new Types.ObjectId(), barcode: 'DUP' },
    );
    state.snapp.push({ _id: 'ambiguous', barcode: 'DUP', quantity: 1 });

    const rows = await collectOrphanMarketplaceListings();

    expect(rows).toHaveLength(1);
    expect(rows[0].reason).toBe('barcode_ambiguous');
  });

  it('does not contact Snapp when automatic marketplace mutation is disabled', async () => {
    state.snapp.push({
      _id: 'snp-live',
      vendorId: 's-vendor',
      barcode: 'LIVE',
      quantity: 9,
    });
    state.dgk.push({
      _id: 'dgk-live',
      vendorId: 'd-vendor',
      dgkVariantId: 12,
      quantity: 9,
    });

    const result = await failCloseMarketplaceChannels(['snapp']);

    expect(result).toMatchObject({ found: 1, zeroed: 0, failed: 0, skipped: 1 });
    expect(snpSyncStock).not.toHaveBeenCalled();
    expect(updateDgkVariantStockById).not.toHaveBeenCalled();
  });
});
