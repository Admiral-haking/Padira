import mongoose, { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WMS_ENABLED } from '@/lib/feature-flags';

const state = vi.hoisted(() => ({
  baseQuantity: 3,
  variantQuantities: {} as Record<string, number>,
  movements: [] as any[],
  adjustCalls: [] as number[],
  adjustedVariantIds: [] as string[],
  orderInventoryState: 'pending',
  orderLedgerVersion: 1 as number | undefined,
  /** Physical bin moves requested by the WMS bridge, as `+3` / `-3` strings. */
  wmsBridgeCalls: [] as string[],
  frozenVariantIds: [] as string[],
  zeroPushVariantIds: [] as string[],
}));

const logAuditLater = vi.hoisted(() => vi.fn());

vi.mock('@/observability/audit-log', () => ({ logAuditLater }));

function sessionQuery<T>(value: () => T | Promise<T>) {
  const query: any = {};
  query.session = vi.fn(() => query);
  query.lean = vi.fn(() => query);
  query.exec = vi.fn(() => Promise.resolve(value()));
  query.then = (resolve: (result: T) => unknown, reject: (error: unknown) => unknown) =>
    Promise.resolve(value()).then(resolve, reject);
  return query;
}

vi.mock('@/models/inventory/MarketplaceInventoryMovement', () => ({
  ensureMarketplaceInventoryMovementIndexes: vi.fn().mockResolvedValue(undefined),
  default: {
    findOne: vi.fn((filter: any) =>
      sessionQuery(() => {
        if (filter.operationKey) {
          return state.movements.find((row) => row.operationKey === filter.operationKey) ?? null;
        }
        const operationVersion =
          typeof filter.operationVersion === 'string' ? filter.operationVersion : undefined;
        return (
          state.movements.find(
            (row) =>
              row.channel === filter.channel &&
              row.vendorId === filter.vendorId &&
              row.externalOrderId === filter.externalOrderId &&
              row.inventoryLineKey === filter.inventoryLineKey &&
              row.operation === filter.operation &&
              row.operationVersion === operationVersion,
          ) ?? null
        );
      }),
    ),
    find: vi.fn(
      (filter: {
        channel: string;
        vendorId: string;
        externalOrderId: string;
        inventoryLineKey: string;
      }) =>
        sessionQuery(() =>
          state.movements.filter(
            (row) =>
              row.channel === filter.channel &&
              row.vendorId === filter.vendorId &&
              row.externalOrderId === filter.externalOrderId &&
              row.inventoryLineKey === filter.inventoryLineKey,
          ),
        ),
    ),
    create: vi.fn(async ([movement]: any[]) => {
      const created = { ...movement, _id: new Types.ObjectId() };
      state.movements.push(created);
      return [created];
    }),
  },
}));

vi.mock('@/models/catalog/Product', () => ({
  default: {
    findOne: vi.fn((filter: Record<string, unknown>) =>
      sessionQuery(() => {
        const variantId = String(filter['variants._id']);
        const baseQuantity = Object.prototype.hasOwnProperty.call(
          state.variantQuantities,
          variantId,
        )
          ? state.variantQuantities[variantId]
          : state.baseQuantity;
        return {
          variants: [
            {
              inventory: {
                baseQuantity,
                quantity: baseQuantity,
              },
            },
          ],
        };
      }),
    ),
    updateOne: vi.fn(async (filter: Record<string, unknown>) => {
      state.frozenVariantIds.push(String(filter['variants._id']));
      return { matchedCount: 1, modifiedCount: 1 };
    }),
  },
}));

vi.mock('@/services/sync/service-stock', () => ({
  syncVariantStockById: vi.fn(async (variantId: unknown) => {
    state.zeroPushVariantIds.push(String(variantId));
    return { attempted: 1, succeeded: 1, failed: 0, errors: [] };
  }),
}));

// The physical half of a sale. Asserted here so the ledger can never move
// catalog stock without moving the bin it came out of.
vi.mock('@/services/wms/orderStockBridge', () => ({
  consumeWmsStockForOrder: vi.fn(async ({ quantity }: { quantity: number }) => {
    state.wmsBridgeCalls.push(`-${quantity}`);
    return {
      managed: false,
      requestedQuantity: quantity,
      appliedQuantity: 0,
      shortfallQuantity: 0,
      allocations: [],
    };
  }),
  returnWmsStockForOrder: vi.fn(async ({ quantity }: { quantity: number }) => {
    state.wmsBridgeCalls.push(`+${quantity}`);
    return {
      managed: false,
      requestedQuantity: quantity,
      appliedQuantity: 0,
      shortfallQuantity: 0,
      allocations: [],
    };
  }),
}));

vi.mock('@/services/inventory/variant-inventory-state', () => ({
  adjustVariantBaseQuantity: vi.fn(async (variantId: unknown, delta: number) => {
    const key = String(variantId);
    state.adjustCalls.push(delta);
    state.adjustedVariantIds.push(key);
    if (Object.prototype.hasOwnProperty.call(state.variantQuantities, key)) {
      state.variantQuantities[key] = Math.max(0, state.variantQuantities[key] + delta);
      return state.variantQuantities[key];
    }
    state.baseQuantity = Math.max(0, state.baseQuantity + delta);
    return state.baseQuantity;
  }),
}));

import {
  applyMarketplaceInventoryMovement,
  buildMarketplaceInventoryCompensation,
  buildMarketplaceInventoryOperationKey,
  computeMarketplaceAppliedDelta,
  isLegacyMarketplaceInventoryOrder,
} from '@/services/inventory/marketplace-order-movement';

describe('marketplace inventory movement', () => {
  const orderDocumentId = new Types.ObjectId('507f1f77bcf86cd799439011');
  const variantId = new Types.ObjectId('507f191e810c19729de860ea');
  const orderModel = {
    findOne: vi.fn(() =>
      sessionQuery(() => ({
        _id: orderDocumentId,
        inventoryState: state.orderInventoryState,
        inventoryLedgerVersion: state.orderLedgerVersion,
      })),
    ),
    updateOne: vi.fn().mockResolvedValue({ matchedCount: 1 }),
  } as any;

  beforeEach(() => {
    state.baseQuantity = 3;
    for (const key of Object.keys(state.variantQuantities)) delete state.variantQuantities[key];
    state.movements.length = 0;
    state.adjustCalls.length = 0;
    state.adjustedVariantIds.length = 0;
    state.wmsBridgeCalls.length = 0;
    state.frozenVariantIds.length = 0;
    state.zeroPushVariantIds.length = 0;
    state.orderInventoryState = 'pending';
    state.orderLedgerVersion = 1;
    vi.clearAllMocks();
    vi.spyOn(mongoose, 'startSession').mockResolvedValue({
      withTransaction: vi.fn(async (callback: () => Promise<unknown>) => callback()),
      endSession: vi.fn().mockResolvedValue(undefined),
    } as any);
  });

  it('uses a deterministic channel/order-item/operation key', () => {
    expect(
      buildMarketplaceInventoryOperationKey({
        channel: 'snapp',
        vendorId: 'vendor:one',
        externalOrderId: 42,
        externalOrderItemId: 'line/7',
        operation: 'restore',
        operationVersion: 'target-1',
      }),
    ).toBe('marketplace-inventory-v1:snapp:vendor%3Aone:42:line%2F7:restore:target-1');
  });

  it('rejects new SnapShop reservations at the ledger boundary', async () => {
    await expect(
      applyMarketplaceInventoryMovement({
        channel: 'snapp',
        vendorId: 'vendor-1',
        externalOrderId: 42,
        externalOrderItemId: 7,
        operation: 'reserve',
        orderModel,
        orderDocumentId,
        orderSet: {},
        targetInventoryState: 'reserved',
        variantIds: [variantId],
        quantityDelta: 1,
      }),
    ).rejects.toThrow('snapp_inventory_reservations_disabled');
  });

  it('builds an idempotent inverse only for uniform applied deltas', () => {
    expect(
      buildMarketplaceInventoryCompensation({
        operation: 'deduct',
        operationKey: 'movement-1',
        adjustments: [{ appliedDelta: -2 }, { appliedDelta: -2 }],
      }),
    ).toEqual({
      operation: 'restore',
      quantityDelta: 2,
      operationVersion: 'compensate:movement-1',
    });
    expect(() =>
      buildMarketplaceInventoryCompensation({
        operation: 'deduct',
        operationKey: 'movement-2',
        adjustments: [{ appliedDelta: -2 }, { appliedDelta: -1 }],
      }),
    ).toThrow('marketplace_inventory_compensation_requires_uniform_delta');
  });

  it('classifies legacy orders by a persisted ledger marker, never process time', () => {
    const baseline = { requestedDeduction: 2 };
    const ancientAppliedOrder = {
      inventoryState: 'applied',
      inventoryLedgerVersion: undefined,
      createdAt: new Date('2000-01-01T00:00:00.000Z'),
    };
    const futureAppliedOrder = {
      inventoryState: 'applied',
      inventoryLedgerVersion: undefined,
      createdAt: new Date('2100-01-01T00:00:00.000Z'),
    };
    expect(isLegacyMarketplaceInventoryOrder(ancientAppliedOrder, baseline)).toBe(true);
    expect(isLegacyMarketplaceInventoryOrder(futureAppliedOrder, baseline)).toBe(true);
    expect(
      isLegacyMarketplaceInventoryOrder(
        { inventoryState: 'applied', inventoryLedgerVersion: undefined },
        baseline,
      ),
    ).toBe(true);
    expect(
      isLegacyMarketplaceInventoryOrder(
        { inventoryState: 'applied', inventoryLedgerVersion: 1 },
        baseline,
      ),
    ).toBe(false);
    expect(
      isLegacyMarketplaceInventoryOrder(
        { inventoryState: 'failed', inventoryLedgerVersion: undefined },
        baseline,
      ),
    ).toBe(false);
  });

  it('consumes oversell shortfall before restoring a partial cancellation', () => {
    expect(
      computeMarketplaceAppliedDelta({
        operation: 'restore',
        requestedDelta: 3,
        baseQuantityBefore: 0,
        outstandingDeduction: 3,
        outstandingRequestedDeduction: 5,
      }),
    ).toMatchObject({
      appliedDelta: 1,
      shortfall: 2,
      baseQuantityAfter: 1,
    });
  });

  it('clamps an oversell deduction and restores only the amount actually deducted', async () => {
    const common = {
      channel: 'digikala' as const,
      vendorId: 'vendor-1',
      externalOrderId: 100,
      externalOrderItemId: 200,
      orderModel,
      orderDocumentId,
      orderSet: {},
      inventoryLineKey: 'order:100:line:stable',
      variantIds: [variantId],
    };

    const deducted = await applyMarketplaceInventoryMovement({
      ...common,
      operation: 'deduct',
      targetInventoryState: 'applied',
      quantityDelta: -5,
      clampToZero: true,
    });

    expect(deducted.duplicate).toBe(false);
    expect(logAuditLater).toHaveBeenCalledWith(
      expect.objectContaining({
        entity: 'marketplace-inventory',
        metadata: expect.objectContaining({
          platform: 'digikala',
          account: 'vendor-1',
          requestedQuantity: 5,
          appliedQuantity: 3,
          shortfallQuantity: 2,
          classification: 'data_error',
        }),
      }),
    );
    expect(deducted.frozenVariantIds).toEqual([]);
    expect(state.frozenVariantIds).toEqual([]);
    expect(state.zeroPushVariantIds).toEqual([String(variantId)]);
    expect(state.baseQuantity).toBe(0);
    expect(state.adjustCalls).toEqual([-3]);
    expect(state.movements[0].adjustments[0]).toMatchObject({
      requestedDelta: -5,
      appliedDelta: -3,
      shortfall: 2,
      baseQuantityBefore: 3,
      baseQuantityAfter: 0,
    });
    expect(orderModel.updateOne).toHaveBeenLastCalledWith(
      expect.any(Object),
      expect.objectContaining({
        $set: expect.objectContaining({
          inventoryRequestedQuantity: 5,
          inventoryAppliedQuantity: 3,
          inventoryShortfallQuantity: 2,
          inventoryOversold: true,
        }),
      }),
      expect.any(Object),
    );

    const duplicateDeduct = await applyMarketplaceInventoryMovement({
      ...common,
      operation: 'deduct',
      targetInventoryState: 'applied',
      quantityDelta: -5,
      clampToZero: true,
    });
    expect(duplicateDeduct.duplicate).toBe(true);
    expect(state.adjustCalls).toEqual([-3]);

    const changedUpstreamItemId = await applyMarketplaceInventoryMovement({
      ...common,
      externalOrderItemId: 201,
      operation: 'deduct',
      targetInventoryState: 'applied',
      quantityDelta: -5,
      clampToZero: true,
    });
    expect(changedUpstreamItemId.duplicate).toBe(true);
    expect(changedUpstreamItemId.movementId).toBe(deducted.movementId);
    expect(state.adjustCalls).toEqual([-3]);

    const restored = await applyMarketplaceInventoryMovement({
      ...common,
      operation: 'restore',
      targetInventoryState: 'reverted',
      quantityDelta: 5,
    });

    expect(restored.duplicate).toBe(false);
    expect(state.baseQuantity).toBe(3);
    expect(state.adjustCalls).toEqual([-3, 3]);
    expect(state.movements[1].adjustments[0]).toMatchObject({
      requestedDelta: 5,
      appliedDelta: 3,
      shortfall: 2,
      baseQuantityBefore: 0,
      baseQuantityAfter: 3,
    });

    const duplicateRestore = await applyMarketplaceInventoryMovement({
      ...common,
      operation: 'restore',
      targetInventoryState: 'reverted',
      quantityDelta: 5,
    });
    expect(duplicateRestore.duplicate).toBe(true);
    expect(state.baseQuantity).toBe(3);
    expect(state.adjustCalls).toEqual([-3, 3]);
    // The bin moves exactly what the catalog moved — clamped amount included —
    // and a duplicate operation moves neither.
    expect(state.wmsBridgeCalls).toEqual(WMS_ENABLED ? ['-3', '+3'] : []);
  });

  it('creates a conservative marked baseline without inventing legacy stock', async () => {
    state.baseQuantity = 0;
    state.orderInventoryState = 'applied';
    state.orderLedgerVersion = undefined;
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const result = await applyMarketplaceInventoryMovement({
      channel: 'basalaam',
      vendorId: 'vendor-1',
      externalOrderId: 100,
      externalOrderItemId: 200,
      inventoryLineKey: 'order:100:item:200',
      operation: 'restore',
      orderModel,
      orderDocumentId,
      orderSet: {},
      targetInventoryState: 'pending',
      variantIds: [variantId],
      quantityDelta: 3,
      legacyBaseline: {
        requestedDeduction: 3,
      },
    });

    expect(result.legacyBaselineCreated).toBe(true);
    expect(state.baseQuantity).toBe(0);
    expect(state.adjustCalls).toEqual([]);
    expect(state.movements).toHaveLength(2);
    expect(state.movements[0]).toMatchObject({
      operation: 'deduct',
      operationVersion: 'legacy-baseline',
      metadata: {
        legacyBackfill: true,
        manualReviewRequired: true,
        assumption: 'historical-applied-amount-unknown',
      },
    });
    expect(state.movements[0].adjustments[0]).toMatchObject({
      requestedDelta: -3,
      appliedDelta: 0,
      shortfall: 3,
    });
    expect(state.movements[1]).toMatchObject({ operation: 'restore' });
    expect(state.movements[1].adjustments[0]).toMatchObject({
      requestedDelta: 3,
      appliedDelta: 0,
      shortfall: 3,
    });
  });

  it('restores every deduction-ledger variant after the marketplace mapping is deleted', async () => {
    const firstVariantId = new Types.ObjectId('507f191e810c19729de860ea');
    const secondVariantId = new Types.ObjectId('507f191e810c19729de860eb');
    state.variantQuantities[firstVariantId.toHexString()] = 5;
    state.variantQuantities[secondVariantId.toHexString()] = 2;

    const common = {
      channel: 'basalaam' as const,
      vendorId: 'vendor-1',
      externalOrderId: 901,
      externalOrderItemId: 77,
      inventoryLineKey: 'order:901:item:77',
      orderModel,
      orderDocumentId,
      orderSet: {},
    };
    await applyMarketplaceInventoryMovement({
      ...common,
      operation: 'deduct',
      targetInventoryState: 'applied',
      variantIds: [firstVariantId, secondVariantId],
      quantityDelta: -2,
      clampToZero: true,
    });
    expect(state.variantQuantities).toMatchObject({
      [firstVariantId.toHexString()]: 3,
      [secondVariantId.toHexString()]: 0,
    });

    const restored = await applyMarketplaceInventoryMovement({
      ...common,
      operation: 'restore',
      targetInventoryState: 'pending',
      // Simulates a deleted Basalam/Snapp/Digikala mapping row.
      variantIds: [],
      quantityDelta: 2,
    });

    expect(restored.variantIds).toEqual([
      firstVariantId.toHexString(),
      secondVariantId.toHexString(),
    ]);
    expect(state.variantQuantities).toMatchObject({
      [firstVariantId.toHexString()]: 5,
      [secondVariantId.toHexString()]: 2,
    });
    expect(state.adjustedVariantIds).toEqual([
      firstVariantId.toHexString(),
      secondVariantId.toHexString(),
      firstVariantId.toHexString(),
      secondVariantId.toHexString(),
    ]);
  });

  it('keeps the same Snapp product line independent across different orders', async () => {
    const common = {
      channel: 'snapp' as const,
      vendorId: 'vendor-1',
      externalOrderItemId: 'same-product-id',
      inventoryLineKey: 'same-product-id',
      orderModel,
      orderDocumentId,
      orderSet: {},
      operation: 'deduct' as const,
      operationVersion: 'target-1',
      targetInventoryState: 'applied',
      variantIds: [variantId],
      quantityDelta: -1,
      clampToZero: true,
    };

    const first = await applyMarketplaceInventoryMovement({
      ...common,
      externalOrderId: 1001,
    });
    const second = await applyMarketplaceInventoryMovement({
      ...common,
      externalOrderId: 1002,
    });

    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(false);
    expect(state.adjustCalls).toEqual([-1, -1]);
    expect(state.movements.map((movement) => movement.externalOrderId)).toEqual(['1001', '1002']);
  });

  it('keeps restore strict for a ledger-versioned order', async () => {
    state.baseQuantity = 0;
    state.orderInventoryState = 'applied';
    state.orderLedgerVersion = 1;

    await expect(
      applyMarketplaceInventoryMovement({
        channel: 'basalaam',
        vendorId: 'vendor-1',
        externalOrderId: 100,
        externalOrderItemId: 200,
        operation: 'restore',
        orderModel,
        orderDocumentId,
        orderSet: {},
        targetInventoryState: 'pending',
        variantIds: [variantId],
        quantityDelta: 3,
        legacyBaseline: {
          requestedDeduction: 3,
        },
      }),
    ).rejects.toThrow('marketplace_inventory_restore_without_deduction');

    expect(state.movements).toHaveLength(0);
    expect(state.adjustCalls).toHaveLength(0);
  });

  it('never baselines an old failed deduction that was not applied', async () => {
    state.baseQuantity = 2;
    state.orderInventoryState = 'failed';
    state.orderLedgerVersion = undefined;

    await expect(
      applyMarketplaceInventoryMovement({
        channel: 'digikala',
        vendorId: 'vendor-1',
        externalOrderId: 100,
        externalOrderItemId: 200,
        operation: 'restore',
        orderModel,
        orderDocumentId,
        orderSet: {},
        targetInventoryState: 'reverted',
        variantIds: [variantId],
        quantityDelta: 2,
        legacyBaseline: { requestedDeduction: 2 },
      }),
    ).rejects.toThrow('marketplace_inventory_restore_without_deduction');

    expect(state.baseQuantity).toBe(2);
    expect(state.movements).toHaveLength(0);
    expect(state.adjustCalls).toHaveLength(0);
  });
});
