import { describe, expect, it } from 'vitest';

import type { VariantSchema } from '@/models/catalog/Product';
import type { InvoiceDocument } from '@/models/orders/Invoice';
import { applyQuantityConstraints, type CartLine } from '@/components/cart/CartProvider';
import {
  computeInventoryDelta,
  InventoryAdjustmentError,
} from '@/services/orders/invoice-inventory';
import { invoiceLineSchema } from '@/orders/validation/invoiceSchemas';

const productId = '507f1f77bcf86cd799439011';
const variantId = '507f191e810c19729de860ea';

function variantWithTrackingUnit(
  trackingUnit: VariantSchema['inventory']['trackingUnit'],
): VariantSchema {
  return {
    inventory: { trackingUnit, quantity: 10 },
  } as unknown as VariantSchema;
}

function invoiceLine(
  line: Partial<InvoiceDocument['lines'][number]>,
): InvoiceDocument['lines'][number] {
  return line as InvoiceDocument['lines'][number];
}

describe('invoice quantity precision', () => {
  it('normalizes per-unit cart quantities to three decimals', () => {
    const line = {
      productId,
      productSlug: 'weighted-product',
      title: 'Weighted product',
      variantId,
      sku: 'WEIGHT-1',
      priceModel: 'per_unit',
      requestedQty: 1.2344,
      requestedUnit: 'kg',
      unitOfMeasure: 'kg',
      unitPriceBase: 100,
    } satisfies CartLine;

    expect(applyQuantityConstraints(line).requestedQty).toBe(1.234);
    expect(
      applyQuantityConstraints({
        ...line,
        requestedQty: 0.1,
        minimumOrderQuantity: 0.125,
        maximumOrderQuantity: 2.345,
      }).requestedQty,
    ).toBe(0.125);
    expect(
      applyQuantityConstraints({
        ...line,
        requestedQty: 3,
        minimumOrderQuantity: 0.125,
        maximumOrderQuantity: 2.345,
      }).requestedQty,
    ).toBe(2.345);
  });

  it('accepts millesimal requested quantities and rejects excess precision at the API boundary', () => {
    expect(invoiceLineSchema.safeParse({ productId, variantId, requestedQty: 0.001 }).success).toBe(
      true,
    );
    expect(
      invoiceLineSchema.safeParse({ productId, variantId, requestedQty: 0.0001 }).success,
    ).toBe(false);
  });

  it('requires whole fixed-price quantities at the API boundary', () => {
    expect(invoiceLineSchema.safeParse({ productId, variantId, qty: 2 }).success).toBe(true);
    expect(invoiceLineSchema.safeParse({ productId, variantId, qty: 1.5 }).success).toBe(false);
  });

  it('keeps a valid three-decimal inventory delta', () => {
    const delta = computeInventoryDelta(
      invoiceLine({
        priceModel: 'per_unit',
        requestedQty: 1.234,
        requestedUnit: 'kg',
        unitOfMeasure: 'kg',
      }),
      variantWithTrackingUnit('kg'),
    );

    expect(delta).toBe(1.234);
    expect(
      computeInventoryDelta(
        invoiceLine({
          priceModel: 'per_unit',
          requestedQty: 0.001,
          requestedUnit: 'kg',
          unitOfMeasure: 'kg',
        }),
        variantWithTrackingUnit('kg'),
      ),
    ).toBe(0.001);
  });

  it('rounds harmless conversion noise but preserves millesimal inventory', () => {
    const delta = computeInventoryDelta(
      invoiceLine({
        priceModel: 'per_unit',
        requestedQty: 1234,
        requestedUnit: 'g',
        unitOfMeasure: 'g',
      }),
      variantWithTrackingUnit('kg'),
    );

    expect(delta).toBe(1.234);
  });

  it('rejects fractional deltas for countable inventory units', () => {
    expect(() =>
      computeInventoryDelta(
        invoiceLine({
          priceModel: 'per_unit',
          requestedQty: 0.5,
          requestedUnit: 'unit',
          unitOfMeasure: 'unit',
        }),
        variantWithTrackingUnit('unit'),
      ),
    ).toThrow(InventoryAdjustmentError);
  });

  it('rejects a conversion result with more than three decimals before rounding', () => {
    expect(() =>
      computeInventoryDelta(
        invoiceLine({
          priceModel: 'per_unit',
          requestedQty: 1.234,
          requestedUnit: 'g',
          unitOfMeasure: 'g',
        }),
        variantWithTrackingUnit('kg'),
      ),
    ).toThrow(InventoryAdjustmentError);
  });

  it('rejects fractional fixed-price quantities even for continuous tracking units', () => {
    expect(() =>
      computeInventoryDelta(
        invoiceLine({ priceModel: 'fixed', qty: 1.5 }),
        variantWithTrackingUnit('kg'),
      ),
    ).toThrow(InventoryAdjustmentError);
  });

  it('converts unsupported units into the client-safe inventory error', () => {
    try {
      computeInventoryDelta(
        invoiceLine({
          priceModel: 'per_unit',
          requestedQty: 1,
          requestedUnit: 'lb',
          unitOfMeasure: 'lb',
        }),
        variantWithTrackingUnit('kg'),
      );
      throw new Error('Expected inventory validation to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(InventoryAdjustmentError);
      expect((error as InventoryAdjustmentError).reason).toBe('invalid_inventory_configuration');
    }
  });
});
