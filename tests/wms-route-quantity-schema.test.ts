import { describe, expect, it } from 'vitest';
import {
  wmsBalanceSchema,
  wmsMovementOperationSchema,
  wmsReceiveStockSchema,
} from '@/services/wms/request-schemas';

const ids = {
  productId: '507f1f77bcf86cd799439010',
  variantId: '507f1f77bcf86cd799439011',
};

describe('WMS route quantity validation', () => {
  const idempotencyKey = 'request-507f1f77bcf86cd799439099';

  it('accepts supported decimals on receipt and movement routes', () => {
    expect(
      wmsReceiveStockSchema.parse({
        barcode: 'weighted',
        quantity: '0.5',
        binCode: 'A-01',
        idempotencyKey,
      }).quantity,
    ).toBe(0.5);
    expect(
      wmsMovementOperationSchema.parse({
        op: 'adjust',
        barcode: 'weighted',
        quantityDelta: '-0.125',
        binCode: 'A-01',
        idempotencyKey,
      }),
    ).toMatchObject({ quantityDelta: -0.125 });
  });

  it('rejects precision loss and zero movement deltas', () => {
    expect(
      wmsReceiveStockSchema.safeParse({
        barcode: 'weighted',
        quantity: 0.1234,
        binCode: 'A-01',
        idempotencyKey,
      }).success,
    ).toBe(false);
    expect(
      wmsMovementOperationSchema.safeParse({
        op: 'adjust',
        barcode: 'weighted',
        quantityDelta: 0,
        binCode: 'A-01',
        idempotencyKey,
      }).success,
    ).toBe(false);
  });

  it('rejects receipts, shipments and adjustments without a bin code', () => {
    expect(
      wmsReceiveStockSchema.safeParse({
        barcode: 'weighted',
        quantity: 1,
        idempotencyKey,
      }).success,
    ).toBe(false);
    expect(
      wmsMovementOperationSchema.safeParse({
        op: 'ship',
        barcode: 'weighted',
        quantity: 1,
        idempotencyKey,
      }).success,
    ).toBe(false);
    expect(
      wmsMovementOperationSchema.safeParse({
        op: 'adjust',
        barcode: 'weighted',
        quantityDelta: 1,
        idempotencyKey,
      }).success,
    ).toBe(false);
  });

  it.each([
    {
      label: 'receipt',
      schema: wmsReceiveStockSchema,
      payload: { barcode: 'weighted', quantity: 1, binCode: 'A-01' },
    },
    {
      label: 'shipment',
      schema: wmsMovementOperationSchema,
      payload: { op: 'ship', barcode: 'weighted', quantity: 1, binCode: 'A-01' },
    },
    {
      label: 'adjustment',
      schema: wmsMovementOperationSchema,
      payload: { op: 'adjust', barcode: 'weighted', quantityDelta: 1, binCode: 'A-01' },
    },
    {
      label: 'transfer',
      schema: wmsMovementOperationSchema,
      payload: {
        op: 'transfer',
        barcode: 'weighted',
        quantity: 1,
        fromBinCode: 'A-01',
        toBinCode: 'A-02',
      },
    },
  ])('requires a nonblank idempotency key for $label delta requests', ({ schema, payload }) => {
    expect(schema.safeParse(payload).success).toBe(false);
    expect(schema.safeParse({ ...payload, idempotencyKey: '   ' }).success).toBe(false);
    expect(schema.safeParse({ ...payload, idempotencyKey }).success).toBe(true);
  });

  it('keeps rollback keyless because its deterministic key is derived server-side', () => {
    expect(
      wmsMovementOperationSchema.safeParse({
        op: 'rollback',
        movementId: '507f1f77bcf86cd799439099',
      }).success,
    ).toBe(true);
  });

  it('rejects reserved quantity greater than physical quantity', () => {
    expect(
      wmsBalanceSchema.safeParse({
        ...ids,
        binCode: 'A-01',
        quantity: 1,
        reservedQuantity: 2,
      }).success,
    ).toBe(false);
  });
});
