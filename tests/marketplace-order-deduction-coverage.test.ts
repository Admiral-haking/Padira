import { describe, expect, it } from 'vitest';
import {
  decideBslInventoryAction,
  hasBslShipmentChange,
  isBslCanceledStatus,
  resolveBslNextOrdersCursor,
} from '@/services/basalaam/syncOrders';
import {
  hasSnpShipmentEvidence,
  resolveSnpEffectiveQuantity,
  resolveSnpNextOrdersCursor,
} from '@/services/snapp/sync-orders';
import { resolveSingleMarketplaceVariantId } from '@/services/inventory/marketplace-variant-mapping';

const DAY_MS = 1e3 * 60 * 60 * 24;
const NOW = Date.UTC(2026, 7, 4);
const fresh = new Date(NOW - DAY_MS).toISOString();
const stale = new Date(NOW - 30 * DAY_MS).toISOString();

/** «جدید», «تایید شده», «ارسال شده», «تحویل شده» — every live Basalam status. */
const BSL_LIVE_STATUS_IDS = [3739, 3237, 3240, 3242];

describe('marketplace order variant mapping', () => {
  it('collapses duplicate rows but rejects distinct site variants', () => {
    expect(resolveSingleMarketplaceVariantId(['variant-1', 'variant-1'], 'test')).toBe('variant-1');
    expect(() =>
      resolveSingleMarketplaceVariantId(['variant-1', 'variant-2'], 'basalaam:vendor:order:item'),
    ).toThrow('marketplace_inventory_mapping_ambiguous:basalaam:vendor:order:item');
  });
});

describe('Snapp order pagination', () => {
  it('fails truncated or looping cursor chains', () => {
    expect(() =>
      resolveSnpNextOrdersCursor({ requestedCursor: 'page-1', nextCursor: '', hasMore: true }),
    ).toThrow('snapp_orders_pagination_cursor_missing');
    expect(() =>
      resolveSnpNextOrdersCursor({
        requestedCursor: 'page-1',
        nextCursor: 'page-1',
        hasMore: true,
      }),
    ).toThrow('snapp_orders_pagination_cursor_repeated');
    expect(
      resolveSnpNextOrdersCursor({
        requestedCursor: 'page-1',
        nextCursor: 'page-2',
        hasMore: true,
      }),
    ).toBe('page-2');
    expect(
      resolveSnpNextOrdersCursor({ requestedCursor: 'page-2', nextCursor: '', hasMore: false }),
    ).toBeNull();
  });
});

describe('Snapp effective sold quantity', () => {
  it('requires shipment evidence before treating a live line as shipped', () => {
    expect(hasSnpShipmentEvidence({ shipment_status: 'CONFIRMED' })).toBe(false);
    expect(hasSnpShipmentEvidence({ shipment_status: 'SHIPPED' })).toBe(true);
    expect(hasSnpShipmentEvidence({ tracking_code: 'TRK-1' })).toBe(true);
  });
  it('deducts an order first observed as delivered even with a newer item status', () => {
    expect(
      resolveSnpEffectiveQuantity({
        item_status: 'FULFILLED',
        order_status: 'DELIVERED',
        quantity: 4,
        canceled_quantity: 1,
      }),
    ).toBe(3);
  });

  it('treats a canceled order as fully canceled regardless of item status', () => {
    expect(
      resolveSnpEffectiveQuantity({
        item_status: 'CONFIRMED',
        order_status: 'CANCELED',
        quantity: 4,
        canceled_quantity: 0,
      }),
    ).toBe(0);
  });

  it('does not invent a transition for wholly unknown statuses', () => {
    expect(
      resolveSnpEffectiveQuantity({
        item_status: 'FUTURE_STATUS',
        order_status: 'FUTURE_ORDER_STATUS',
        quantity: 2,
      }),
    ).toBeUndefined();
  });
});

describe('Basalam order pagination', () => {
  it('stops on an empty cursor and rejects a repeated cursor', () => {
    expect(resolveBslNextOrdersCursor({ requestedCursor: 'page-1', nextCursor: '' })).toBeNull();
    expect(resolveBslNextOrdersCursor({ requestedCursor: 'page-1', nextCursor: 'page-2' })).toBe(
      'page-2',
    );
    expect(() =>
      resolveBslNextOrdersCursor({ requestedCursor: 'page-1', nextCursor: 'page-1' }),
    ).toThrow('basalaam_orders_pagination_cursor_repeated');
  });
});

describe('Basalam shipment persistence', () => {
  it('does not skip a newly-added receipt when the order status is unchanged', () => {
    expect(
      hasBslShipmentChange(
        {
          post_receipt: {
            id: 991,
            tracking_code: 'TRK-991',
            tracking_link: 'https://tracking.example/991',
            updated_at: '2026-10-19T10:00:00.000Z',
          },
          shipping_method: { current: { title: 'پست پیشتاز' } },
        } as any,
        {},
      ),
    ).toBe(true);
  });

  it('treats an already-persisted receipt as unchanged', () => {
    expect(
      hasBslShipmentChange(
        {
          post_receipt: {
            id: 991,
            tracking_code: 'TRK-991',
            tracking_link: 'https://tracking.example/991',
            updated_at: '2026-10-19T10:00:00.000Z',
          },
          shipping_method: { current: { title: 'پست پیشتاز' } },
        } as any,
        {
          trackingCode: 'TRK-991',
          shipmentNumber: '991',
          trackingLink: 'https://tracking.example/991',
          shippingMethod: 'پست پیشتاز',
          shippedAt: new Date('2026-10-19T10:00:00.000Z'),
        },
      ),
    ).toBe(false);
  });
});

describe('Basalam order inventory decisions', () => {
  it('reserves a live order until shipment evidence exists', () => {
    for (const statusId of BSL_LIVE_STATUS_IDS) {
      expect(
        decideBslInventoryAction({ statusId, updatedAt: fresh, now: NOW }),
        `status ${statusId} must reserve`,
      ).toBe('reserve');
      expect(
        decideBslInventoryAction({
          statusId,
          hasShipmentEvidence: true,
          updatedAt: fresh,
          now: NOW,
        }),
      ).toBe('deduct');
    }
  });

  it('releases a reservation when the order is canceled before shipment', () => {
    expect(
      decideBslInventoryAction({
        statusId: BSL_LIVE_STATUS_IDS[0],
        inventoryState: 'reserved',
        updatedAt: fresh,
        now: NOW,
      }),
    ).toBe('settled');
    expect(
      decideBslInventoryAction({
        statusId: 3067,
        inventoryState: 'reserved',
        updatedAt: fresh,
        now: NOW,
      }),
    ).toBe('release');
  });

  it('deducts exactly once — an applied line stays settled through every status', () => {
    for (const statusId of BSL_LIVE_STATUS_IDS) {
      expect(
        decideBslInventoryAction({
          statusId,
          inventoryState: 'applied',
          updatedAt: fresh,
          now: NOW,
        }),
      ).toBe('settled');
    }
  });

  it('restores only stock that actually left, and only on a cancel status', () => {
    for (const statusId of [3067, 3233, 6440]) {
      expect(isBslCanceledStatus(statusId)).toBe(true);
      expect(
        decideBslInventoryAction({
          statusId,
          inventoryState: 'applied',
          updatedAt: fresh,
          now: NOW,
        }),
      ).toBe('restore');
      // Never deducted → nothing to hand back.
      expect(
        decideBslInventoryAction({
          statusId,
          inventoryState: 'pending',
          updatedAt: fresh,
          now: NOW,
        }),
      ).toBe('settled');
    }
  });

  it('lets an in-flight restore finish instead of re-deducting it', () => {
    for (const inventoryState of ['processing', 'failed']) {
      expect(
        decideBslInventoryAction({
          statusId: 3237,
          inventoryState,
          inventoryProcessingOp: 'restore',
          updatedAt: fresh,
          now: NOW,
        }),
      ).toBe('settled');
    }
  });

  it('retries a deduction that failed on its own terms', () => {
    expect(
      decideBslInventoryAction({
        statusId: 3237,
        inventoryState: 'failed',
        inventoryProcessingOp: 'apply',
        updatedAt: fresh,
        now: NOW,
      }),
    ).toBe('deduct');
  });

  it('retries a known failed deduction after mapping is repaired, regardless of age', () => {
    expect(
      decideBslInventoryAction({
        statusId: 3237,
        inventoryState: 'failed',
        inventoryProcessingOp: 'apply',
        updatedAt: stale,
        now: NOW,
      }),
    ).toBe('deduct');
  });

  it('parks pre-existing history as backlog rather than mass-deducting it', () => {
    expect(decideBslInventoryAction({ statusId: 3242, updatedAt: stale, now: NOW })).toBe(
      'backlog',
    );
    // An old order that DID deduct is simply settled, not backlog.
    expect(
      decideBslInventoryAction({
        statusId: 3242,
        inventoryState: 'applied',
        updatedAt: stale,
        now: NOW,
      }),
    ).toBe('settled');
  });
});

describe('Snapp order line quantity', () => {
  it('sells the confirmed quantity net of partial cancellations', () => {
    expect(
      resolveSnpEffectiveQuantity({ item_status: 'CONFIRMED', quantity: 5, canceled_quantity: 2 }),
    ).toBe(3);
    expect(
      resolveSnpEffectiveQuantity({ item_status: 'CONFIRMED', quantity: 2, canceled_quantity: 9 }),
    ).toBe(0);
    expect(resolveSnpEffectiveQuantity({ item_status: 'CONFIRMED', quantity: 4 })).toBe(4);
  });

  it('zeroes a canceled line', () => {
    expect(resolveSnpEffectiveQuantity({ item_status: 'CANCELED', quantity: 5 })).toBe(0);
  });

  it('reports an unmodelled status instead of restoring stock that may have shipped', () => {
    for (const item_status of ['DELIVERED', 'SHIPPED', 'PREPARING', '']) {
      expect(
        resolveSnpEffectiveQuantity({ item_status, quantity: 5 }),
        `status ${item_status || '(empty)'} must not resolve to a quantity`,
      ).toBeUndefined();
    }
  });
});
