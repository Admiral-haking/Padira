import { describe, expect, it } from 'vitest';
import {
  addressSchema,
  invoiceLineSchema,
  invoicePatchUpdateSchema,
  invoicePricingSchema,
  invoiceProgressUpdateSchema,
  invoiceStatusUpdateSchema,
} from '@/orders/validation/invoiceSchemas';

const productId = '507f1f77bcf86cd799439011';
const variantId = '507f191e810c19729de860ea';
const transportId = '507f1f77bcf86cd799439012';

describe('invoice and checkout validation boundaries', () => {
  it('requires exactly one quantity representation per line', () => {
    expect(invoiceLineSchema.safeParse({ productId, variantId, qty: 1 }).success).toBe(true);
    expect(invoiceLineSchema.safeParse({ productId, variantId, requestedQty: 1.25 }).success).toBe(
      true,
    );
    expect(
      invoiceLineSchema.safeParse({ productId, variantId, qty: 1, requestedQty: 1 }).success,
    ).toBe(false);
    expect(invoiceLineSchema.safeParse({ productId, variantId }).success).toBe(false);
  });

  it('rejects zero, negative and over-precise requested quantities', () => {
    expect(invoiceLineSchema.safeParse({ productId, variantId, requestedQty: 0 }).success).toBe(
      false,
    );
    expect(invoiceLineSchema.safeParse({ productId, variantId, requestedQty: -1 }).success).toBe(
      false,
    );
    expect(
      invoiceLineSchema.safeParse({ productId, variantId, requestedQty: 1.2345 }).success,
    ).toBe(false);
  });

  it('requires a ten-digit postal code', () => {
    const valid = { fname: 'علی', lname: 'کریمی', phone: '09120000000', postalCode: '1234567890' };
    expect(addressSchema.safeParse(valid).success).toBe(true);
    expect(addressSchema.safeParse({ ...valid, postalCode: '123' }).success).toBe(false);
    expect(addressSchema.safeParse({ ...valid, postalCode: '123456789a' }).success).toBe(false);
  });

  it('requires a non-empty checkout and transport identity', () => {
    const result = invoicePricingSchema.safeParse({
      userId: productId,
      transportId,
      lines: [{ productId, variantId, qty: 1 }],
      address: { fname: 'علی', lname: 'کریمی', phone: '09120000000', postalCode: '1234567890' },
    });
    expect(result.success).toBe(true);
    expect(
      invoicePricingSchema.safeParse({
        userId: 'bad',
        transportId,
        lines: [{ productId, variantId, qty: 1 }],
        address: { fname: 'علی', lname: 'کریمی', phone: '09120000000', postalCode: '1234567890' },
      }).success,
    ).toBe(false);
  });

  it('accepts only supported invoice statuses and progress values', () => {
    expect(invoiceStatusUpdateSchema.safeParse({ status: 'paid' }).success).toBe(true);
    expect(invoiceStatusUpdateSchema.safeParse({ status: 'shipped' }).success).toBe(false);
    expect(invoiceProgressUpdateSchema.safeParse({ progress: 'in-progress' }).success).toBe(true);
    expect(invoiceProgressUpdateSchema.safeParse({ progress: 'unknown' }).success).toBe(false);
  });

  it('requires tracking code when an invoice becomes packaged and posted', () => {
    expect(invoicePatchUpdateSchema.safeParse({ progress: 'packaged-posted' }).success).toBe(false);
    expect(
      invoicePatchUpdateSchema.safeParse({
        progress: 'packaged-posted',
        trackingCode: 'TRK-123',
      }).success,
    ).toBe(true);
    expect(invoicePatchUpdateSchema.safeParse({ trackingCode: 'TRK-123' }).success).toBe(false);
  });
});
