import { describe, expect, it } from 'vitest';

import {
  BSL_RETURNED_STATUS_IDS,
  DGK_BOOKED,
  INVOICE_BOOKED,
  SNP_BOOKED,
  resolveInvoiceFinancialDate,
  allocateInvoiceLineRevenue,
  parseTehranAccountingDay,
} from '@/services/accounting/revenueService';

describe('accounting revenue rules', () => {
  it('recognizes every Basalam canceled/returned status used by sync and historical UI', () => {
    expect(BSL_RETURNED_STATUS_IDS).toEqual([3067, 3233, 6440, 3429]);
  });

  it('keeps the status list unique to avoid ambiguous accounting buckets', () => {
    expect(new Set(BSL_RETURNED_STATUS_IDS).size).toBe(BSL_RETURNED_STATUS_IDS.length);
  });

  it('recognizes site revenue only after payment', () => {
    expect(INVOICE_BOOKED).toEqual(['paid']);
  });

  it('uses only realized Digikala orders for summary and products', () => {
    expect(DGK_BOOKED).toEqual(['processed']);
    expect(DGK_BOOKED).not.toContain('pending');
    expect(DGK_BOOKED).not.toContain('canceled');
    expect(DGK_BOOKED).not.toContain('returned');
  });

  it('excludes canceled Snapp orders from recognized revenue', () => {
    expect(SNP_BOOKED).toEqual(['CONFIRMED']);
    expect(SNP_BOOKED).not.toContain('CANCELED');
  });

  it('uses payment and refund timestamps as the site accounting date', () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    const paidAt = new Date('2026-01-02T00:00:00Z');
    const refundedAt = new Date('2026-01-03T00:00:00Z');
    expect(resolveInvoiceFinancialDate({ status: 'paid', createdAt, paidAt })).toEqual(paidAt);
    expect(
      resolveInvoiceFinancialDate({ status: 'refunded', createdAt, paidAt, refundedAt }),
    ).toEqual(refundedAt);
    expect(resolveInvoiceFinancialDate({ status: 'paid', createdAt })).toEqual(createdAt);
  });

  it('parses accounting days at Tehran midnight and rejects normalized invalid dates', () => {
    expect(parseTehranAccountingDay('2026-08-25').toISOString()).toBe('2026-08-24T20:30:00.000Z');
    expect(() => parseTehranAccountingDay('2026-02-31')).toThrow('invalid_date');
    expect(() => parseTehranAccountingDay('25/08/2026')).toThrow('invalid_date');
  });

  it('allocates discount and shipping proportionally so product revenue reconciles', () => {
    const first = allocateInvoiceLineRevenue(200, 300, 270);
    const second = allocateInvoiceLineRevenue(100, 300, 270);
    expect(first + second).toBe(270);
  });
});
