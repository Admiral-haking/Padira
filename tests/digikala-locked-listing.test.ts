import { describe, expect, it } from 'vitest';

import {
  asDgkSalesLockedOrInactiveError,
  DgkSalesLockedOrInactiveError,
  isDgkSalesLockedOrInactiveError,
  isTerminalMarketplaceStockPushError,
} from '@/services/digikala/listing-state';
import { planMarketplaceResyncTargets } from '@/services/sync/marketplace-resync-planner';
import { classifyMarketplaceError } from '@/services/marketplace/adapter-contract';

describe('Digikala locked or inactive listing classification', () => {
  it('recognizes the provider 400 without treating other 400 validation as locked', () => {
    expect(
      isDgkSalesLockedOrInactiveError({
        status: 400,
        data: { message: 'فروش این تنوع در سایت قفل یا غیرفعال است.' },
      }),
    ).toBe(true);
    expect(
      isDgkSalesLockedOrInactiveError({
        status: 400,
        data: { message: 'کد فروشنده نامعتبر است.' },
      }),
    ).toBe(false);
    expect(
      isDgkSalesLockedOrInactiveError({
        status: 429,
        data: { message: 'فروش این تنوع در سایت قفل یا غیرفعال است.' },
      }),
    ).toBe(false);
  });

  it('creates a stable non-retryable error for the outbox', () => {
    const error = asDgkSalesLockedOrInactiveError(new Error('provider 400'));
    expect(error).toBeInstanceOf(DgkSalesLockedOrInactiveError);
    expect(error.code).toBe('digikala_sales_locked_or_inactive');
    expect(error.status).toBe(400);
    expect(error.retryable).toBe(false);
    expect(isTerminalMarketplaceStockPushError(error.message)).toBe(true);
    expect(classifyMarketplaceError(error)).toBe('conflict');
  });

  it('does not treat cached remote listing state as a local resync lock', () => {
    const plan = planMarketplaceResyncTargets({
      variantId: 'variant-1',
      expectedStock: 2,
      reservationSnapshot: {},
      rows: [
        {
          service: 'dgk',
          vendorId: 'vendor-1',
          barcode: 'SKU-1',
          remoteId: '123',
          active: false,
        },
        {
          service: 'dgk',
          vendorId: 'vendor-1',
          barcode: 'SKU-2',
          remoteId: '124',
          linkageIssue: 'digikala_sales_locked_or_inactive',
        },
      ],
    });

    expect(plan.targets).toHaveLength(2);
    expect(plan.blocked).toHaveLength(0);
  });
});
