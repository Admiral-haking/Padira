import { describe, expect, it } from 'vitest';
import {
  getPriceMismatchDetails,
  getStockMismatchDetails,
} from '@/views/admin/catalog/variants/variant-stock-mismatch';
import type { VariantResponse } from '@/views/admin/catalog/variants/type';

describe('variant marketplace stock formula', () => {
  it('identifies the mismatching listing when a vendor has several linked rows', () => {
    const variant = {
      inventory: { quantity: 5 },
      marketplaceStockBuffer: 1,
      snp: [
        { quantity: 4, vendorId: 'same-vendor', active: true },
        { quantity: 7, vendorId: 'same-vendor', active: true },
        { quantity: 7, vendorId: 'same-vendor', linkageIssue: 'duplicate' },
      ],
    } as unknown as VariantResponse;

    expect(getStockMismatchDetails(variant)).toMatchObject([
      { rowIndex: 1, service: 'اسنپ‌شاپ', actual: 7, expected: 5 },
    ]);
    expect(getStockMismatchDetails(variant)).toHaveLength(1);
  });
  it('uses priority-aware reservations for sequential Digikala rows', () => {
    const variant = {
      inventory: { quantity: 10, trackingUnit: 'unit', lowStockThreshold: 0 },
      marketplaceStockBuffer: 0,
      dgk: [
        { _id: 'a', quantity: 10, sellerReservation: 2, vendorId: 'seller-a', active: true },
        { _id: 'b', quantity: 8, sellerReservation: 1, vendorId: 'seller-b', active: true },
      ],
      snp: [],
      bsl: [],
    } as unknown as VariantResponse;

    expect(getStockMismatchDetails(variant)).toEqual([]);
  });

  it('marks a Basalam row red when its reported stock differs from sellable stock', () => {
    const variant = {
      inventory: { quantity: 4 },
      marketplaceStockBuffer: 0,
      dgk: [],
      snp: [],
      bsl: [{ _id: 'bsl-1', quantity: 2, vendorId: 'پادیرا', active: true }],
    } as unknown as VariantResponse;

    expect(getStockMismatchDetails(variant)).toMatchObject([
      { service: 'باسلام', actual: 2, expected: 4, vendorId: 'پادیرا' },
    ]);
  });

  it('marks a Snapp row red when its reported stock differs from sellable stock', () => {
    const variant = {
      inventory: { quantity: 0 },
      marketplaceStockBuffer: 0,
      dgk: [],
      snp: [{ _id: 'snp-1', quantity: 1, vendorId: 'پادیرا', active: true }],
      bsl: [],
    } as unknown as VariantResponse;

    expect(getStockMismatchDetails(variant)).toMatchObject([
      { service: 'اسنپ‌شاپ', actual: 1, expected: 0, vendorId: 'پادیرا' },
    ]);
  });

  it('does not report disabled or archived marketplace rows as mismatches', () => {
    const variant = {
      inventory: { quantity: 0 },
      dgk: [],
      snp: [
        { quantity: 9, active: false },
        { quantity: 9, active: true, archived: true },
        { quantity: 9, active: true, linkageIssue: 'duplicate' },
      ],
      bsl: [],
    } as unknown as VariantResponse;

    expect(getStockMismatchDetails(variant)).toEqual([]);
  });

  it('accepts the configured marketplace safety buffer', () => {
    const variant = {
      inventory: { quantity: 5 },
      marketplaceStockBuffer: 1,
      dgk: [],
      snp: [{ quantity: 4, active: true }],
      bsl: [],
    } as unknown as VariantResponse;

    expect(getStockMismatchDetails(variant)).toEqual([]);
  });

  it('normalizes negative and non-numeric marketplace quantities safely', () => {
    const variant = {
      inventory: { quantity: 3 },
      dgk: [],
      snp: [{ quantity: -4, active: true }],
      bsl: [{ quantity: 'not-a-number', active: true }],
    } as unknown as VariantResponse;

    const details = getStockMismatchDetails(variant);
    expect(details).toHaveLength(2);
    expect(details.every((detail) => detail.actual === 0)).toBe(true);
  });

  it('ignores a zero-stock marketplace row when the site is also zero', () => {
    const variant = {
      inventory: { quantity: 0 },
      dgk: [],
      snp: [{ quantity: 0, active: true }],
      bsl: [{ quantity: 0, active: true }],
    } as unknown as VariantResponse;

    expect(getStockMismatchDetails(variant)).toEqual([]);
  });

  it('reports provider price drift independently from stock drift', () => {
    const variant = {
      price: { amount: 1_600_000 },
      inventory: { quantity: 5 },
      dgk: [],
      snp: [{ price: 1_590_000, quantity: 5, vendorId: 'پادیرا', active: true }],
      bsl: [{ price: 1_600_000, quantity: 5, vendorId: 'پادیرا', active: true }],
    } as unknown as VariantResponse;

    expect(getPriceMismatchDetails(variant)).toEqual([
      {
        rowIndex: 0,
        service: 'اسنپ‌شاپ',
        vendorId: 'پادیرا',
        actual: 1_590_000,
        expected: 1_600_000,
      },
    ]);
  });
});
