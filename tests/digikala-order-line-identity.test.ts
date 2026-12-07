import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  findResults: [] as any[][],
  findFilters: [] as any[],
  updateOneCalls: [] as Array<{ filter: any; update: any }>,
  updateManyCalls: [] as Array<{ filter: any; update: any }>,
  sbsUpdates: [] as Array<{ filter: any; update: any }>,
}));

vi.mock('@/models/digikala/orders', () => ({
  default: {
    find: vi.fn((filter: any) => {
      state.findFilters.push(filter);
      return {
        limit: vi.fn(async () => state.findResults.shift() ?? []),
      };
    }),
    updateOne: vi.fn(async (filter: any, update: any) => {
      state.updateOneCalls.push({ filter, update });
      return { matchedCount: 1 };
    }),
    updateMany: vi.fn(async (filter: any, update: any) => {
      state.updateManyCalls.push({ filter, update });
      return { matchedCount: filter?._id?.$in?.length ?? 0 };
    }),
  },
}));

vi.mock('@/models/digikala/SbsOrderLineReconciliation', () => ({
  SbsOrderLineReconciliationModel: {
    updateOne: vi.fn(async (filter: any, update: any) => {
      state.sbsUpdates.push({ filter, update });
      return { matchedCount: 1 };
    }),
  },
}));

import {
  dgkActiveInventoryLineKey,
  dgkShipmentInventoryLineKey,
  linkDgkSbsOrderLine,
  resolveDgkHistoryOrderLine,
} from '@/services/digikala/order-line-identity';

describe('Digikala order line identity', () => {
  beforeEach(() => {
    state.findResults.length = 0;
    state.findFilters.length = 0;
    state.updateOneCalls.length = 0;
    state.updateManyCalls.length = 0;
    state.sbsUpdates.length = 0;
    vi.clearAllMocks();
  });

  it('keeps the active line identity through SBS and history for the same vendor', async () => {
    const row = {
      _id: 'line-1',
      vendorId: 'vendor-a',
      dgkOrderId: 101,
      dgkVariantId: 303,
      dgkOrderItemId: 202,
      dgkActiveOrderItemId: 202,
      inventoryLineKey: dgkActiveInventoryLineKey(101, 202),
    };
    state.findResults.push([row], [row]);

    const linked = await linkDgkSbsOrderLine({
      vendorId: 'vendor-a',
      orderId: 101,
      activeOrderItemId: 202,
      variantId: 303,
      shipmentId: 404,
      status: 'processed',
    });
    const history = await resolveDgkHistoryOrderLine({
      vendorId: 'vendor-a',
      orderId: 101,
      variantId: 303,
      shipmentId: 404,
    });

    expect(linked?._id).toBe('line-1');
    expect(history?._id).toBe('line-1');
    expect(history?.inventoryLineKey).toBe('order:101:item:202');
    expect(state.findFilters).toEqual(
      expect.arrayContaining([expect.objectContaining({ vendorId: 'vendor-a', dgkOrderId: 101 })]),
    );
    expect(state.updateOneCalls[0].update.$set).toMatchObject({
      dgkActiveOrderItemId: 202,
      dgkShipmentId: 404,
      inventoryLineKey: 'order:101:item:202',
      status: 'processed',
    });
    expect(state.updateManyCalls).toHaveLength(0);
    expect(state.sbsUpdates[0]).toMatchObject({
      filter: { vendorId: 'vendor-a', orderId: 101, activeOrderItemId: 202 },
      update: { $set: { status: 'resolved' } },
    });
  });

  it('quarantines ambiguous history fallback rows instead of guessing or creating a line', async () => {
    const first = { _id: 'line-1' };
    const second = { _id: 'line-2' };
    state.findResults.push([], [first, second]);

    await expect(
      resolveDgkHistoryOrderLine({
        vendorId: 'vendor-b',
        orderId: 501,
        variantId: 601,
        shipmentId: 701,
      }),
    ).rejects.toThrow('dgk_order_line_ambiguous:history-fallback:vendor-b:501:601');

    expect(state.updateOneCalls).toHaveLength(0);
    expect(state.updateManyCalls).toHaveLength(1);
    expect(state.updateManyCalls[0]).toMatchObject({
      filter: { _id: { $in: [first._id, second._id] } },
      update: {
        $set: {
          inventoryQuarantineReason: 'dgk_order_line_ambiguous:history-fallback:vendor-b:501:601',
        },
      },
    });
  });

  it('builds non-overlapping active and history-only fallback keys', () => {
    expect(dgkActiveInventoryLineKey(1, 2)).toBe('order:1:item:2');
    expect(dgkShipmentInventoryLineKey(1, 2, 3)).toBe('order:1:shipment:2:variant:3');
  });
});
