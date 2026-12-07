import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { createPaymentSchema, verifyQuerySchema } from '@/services/payments/paymentSchemas';
import {
  transportCreateSchema,
  transportQuoteSchema,
  transportUpdateSchema,
} from '@/orders/validation/transportSchemas';

const objectId = () => new Types.ObjectId().toString();

describe('payment request validation', () => {
  it('accepts a valid payment request and trims optional text fields', () => {
    const parsed = createPaymentSchema.safeParse({
      invoiceId: objectId(),
      userId: objectId(),
      amount: 125_000,
      description: '  سفارش فروشگاه  ',
      email: 'buyer@example.com',
      mobile: '+989123456789',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.description).toBe('سفارش فروشگاه');
    }
  });

  it('allows a zero amount when the caller is creating a zero-value payment record', () => {
    expect(
      createPaymentSchema.safeParse({
        invoiceId: objectId(),
        userId: objectId(),
        amount: 0,
      }).success,
    ).toBe(true);
  });

  it.each([
    ['negative amount', { amount: -1 }],
    ['fractional amount', { amount: 12.5 }],
    ['invalid invoice id', { invoiceId: 'not-an-object-id' }],
    ['invalid email', { email: 'not-an-email' }],
    ['invalid mobile characters', { mobile: '0912-345-6789' }],
  ])('rejects %s', (_name, override) => {
    const input = {
      invoiceId: objectId(),
      userId: objectId(),
      amount: 125_000,
      ...override,
    };

    expect(createPaymentSchema.safeParse(input).success).toBe(false);
  });

  it('requires all verification identifiers and an allowed gateway status', () => {
    const valid = {
      Authority: 'A0000000000000000000000000000000001',
      Status: 'OK',
      invoiceId: objectId(),
      tx: objectId(),
    };

    expect(verifyQuerySchema.safeParse(valid).success).toBe(true);
    expect(verifyQuerySchema.safeParse({ ...valid, Status: 'SUCCESS' }).success).toBe(false);
    expect(verifyQuerySchema.safeParse({ ...valid, tx: undefined }).success).toBe(false);
  });
});

describe('transport request validation', () => {
  const pricingRow = {
    destRegion: 'تهران',
    basePrice: 75_000,
    baseWeightLimit: 1,
    baseWeightUnit: 'kg' as const,
    overageStepWeight: 500,
    overageStepUnit: 'g' as const,
    overageStepPrice: 20_000,
    maxWeight: 10,
    label: 'ارسال عادی',
    etaDaysMin: 1,
    etaDaysMax: 3,
  };

  it('accepts a complete carrier definition and preserves extra configuration', () => {
    const parsed = transportCreateSchema.safeParse({
      name: 'پست پیشتاز',
      isActive: true,
      pricingRows: [pricingRow],
      providerCode: 'post-express',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.providerCode).toBe('post-express');
  });

  it.each([
    ['empty name', { name: ' ' }],
    ['no pricing rows', { pricingRows: [] }],
    ['negative base price', { pricingRows: [{ ...pricingRow, basePrice: -1 }] }],
    ['non-positive weight limit', { pricingRows: [{ ...pricingRow, baseWeightLimit: 0 }] }],
    ['invalid weight unit', { pricingRows: [{ ...pricingRow, baseWeightUnit: 'lb' }] }],
    ['fractional eta', { pricingRows: [{ ...pricingRow, etaDaysMin: 1.5 }] }],
    ['eta above limit', { pricingRows: [{ ...pricingRow, etaDaysMax: 61 }] }],
  ])('rejects %s', (_name, override) => {
    expect(
      transportCreateSchema.safeParse({
        name: 'پست پیشتاز',
        pricingRows: [pricingRow],
        ...override,
      }).success,
    ).toBe(false);
  });

  it('allows partial updates but still validates supplied pricing rows', () => {
    expect(transportUpdateSchema.safeParse({ isActive: false }).success).toBe(true);
    expect(transportUpdateSchema.safeParse({ pricingRows: [] }).success).toBe(false);
    expect(transportUpdateSchema.safeParse({ pricingRows: [pricingRow] }).success).toBe(true);
  });

  it('accepts zero-weight quotes and rejects invalid carrier identifiers', () => {
    expect(
      transportQuoteSchema.safeParse({
        carrierId: objectId(),
        totalWeightGrams: 0,
        state: 'تهران',
      }).success,
    ).toBe(true);
    expect(
      transportQuoteSchema.safeParse({ carrierId: 'carrier', totalWeightGrams: 500 }).success,
    ).toBe(false);
    expect(
      transportQuoteSchema.safeParse({ carrierId: objectId(), totalWeightGrams: -1 }).success,
    ).toBe(false);
  });
});
