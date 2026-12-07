import { describe, expect, it } from 'vitest';

import {
  DEFAULT_MARKETPLACE_SNAPSHOT_STALE_AFTER_MS,
  summarizeMarketplaceConnection,
} from '@/services/catalog/marketplace-connection-state';

describe('marketplace connection state', () => {
  const now = new Date('2026-11-06T10:00:00.000Z');

  it('reports a connected database snapshot without making a provider call', () => {
    const result = summarizeMarketplaceConnection(
      'dgk',
      [
        {
          vendorId: 'alma',
          variantId: 'site-variant-1',
          updatedAt: '2026-11-06T09:59:00.000Z',
        },
      ],
      { now },
    );

    expect(result).toMatchObject({
      service: 'dgk',
      status: 'connected',
      connected: true,
      rowCount: 1,
      linkedRowCount: 1,
      stale: false,
      lastSyncedAt: '2026-11-06T09:59:00.000Z',
    });
  });

  it('distinguishes an unlinked database row from no marketplace row', () => {
    expect(
      summarizeMarketplaceConnection(
        'bsl',
        [{ vendorId: 'branch-a', linkageIssue: 'code_not_found' }],
        {
          now,
        },
      ).status,
    ).toBe('needs_review');
    expect(summarizeMarketplaceConnection('bsl', [], { now }).status).toBe('not_connected');
  });

  it('marks an old snapshot stale while keeping the stored connection visible', () => {
    const old = new Date(now.getTime() - DEFAULT_MARKETPLACE_SNAPSHOT_STALE_AFTER_MS - 1);
    const result = summarizeMarketplaceConnection(
      'snp',
      [{ vendorId: 'branch-a', variantId: 'site-variant-1', updatedAt: old }],
      { now },
    );

    expect(result).toMatchObject({
      status: 'stale',
      connected: true,
      stale: true,
      rowCount: 1,
      linkedRowCount: 1,
    });
  });

  it('uses the newest snapshot when multiple vendor rows exist', () => {
    const result = summarizeMarketplaceConnection(
      'dgk',
      [
        { vendorId: 'old', variantId: 'v1', updatedAt: '2026-11-06T08:00:00.000Z' },
        { vendorId: 'new', variantId: 'v1', updatedAt: '2026-11-06T09:59:30.000Z' },
      ],
      { now },
    );

    expect(result.lastSyncedAt).toBe('2026-11-06T09:59:30.000Z');
    expect(result.vendorIds).toEqual(['old', 'new']);
  });
});
