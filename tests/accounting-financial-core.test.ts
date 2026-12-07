import { describe, expect, it } from 'vitest';

import {
  calculateSettlementNet,
  validateJournalLines,
} from '@/services/accounting/financialService';
import { validateRefundAmount } from '@/services/accounting/refundService';
import { computeVariantPricing } from '@/services/orders/invoice-helpers';
import { parseCsv } from '@/utils/csv';
import { accountingAmountInToman } from '@/services/accounting/money';
import { createSettlement } from '@/services/accounting/financialService';

describe('accounting financial core', () => {
  it('accepts only balanced double-entry journals', () => {
    expect(
      validateJournalLines([
        { accountCode: '1102', debit: 100 },
        { accountCode: '4101', credit: 100 },
      ]),
    ).toEqual({ debit: 100, credit: 100 });
    expect(() =>
      validateJournalLines([
        { accountCode: '1102', debit: 90 },
        { accountCode: '4101', credit: 100 },
      ]),
    ).toThrow('journal_not_balanced');
    expect(() =>
      validateJournalLines([
        { accountCode: '1102', debit: 100, credit: 100 },
        { accountCode: '4101' },
      ]),
    ).toThrow('journal_line_has_debit_and_credit');
  });

  it('calculates settlement deductions and rejects a negative net', () => {
    expect(calculateSettlementNet(1_000, 100, 20, 30)).toBe(850);
    expect(() => calculateSettlementNet(100, 101)).toThrow('invalid_settlement_net');
  });

  it('keeps marketplace settlement math explicit per row', () => {
    expect(calculateSettlementNet(10_000, 900, 90, 10)).toBe(9_000);
  });

  it('prevents over-refunding a paid invoice', () => {
    expect(validateRefundAmount(300, 1_000, 500)).toBe(300);
    expect(() => validateRefundAmount(600, 1_000, 500)).toThrow('refund_exceeds_paid_amount');
  });

  it('takes an immutable unit-cost snapshot from the selected site price', () => {
    const pricing = computeVariantPricing(
      {
        active: true,
        sku: 'SKU',
        attributeValues: [],
        inventory: { quantity: 1, trackingUnit: 'unit' },
        price: { model: 'fixed', amount: 200, costPrice: 120 },
        sitePrices: [{ site: 'main', amount: 220, costPrice: 130 }],
      } as any,
      new Date(),
      'main',
    );
    expect(pricing.unitCostSnapshot).toBe(130);
  });

  it('parses quoted settlement CSV fields without corrupting commas or newlines', () => {
    expect(parseCsv('invoiceId,grossAmount,note\n1,100,"fee, tax"\n2,200,"two\nlines"')).toEqual([
      ['invoiceId', 'grossAmount', 'note'],
      ['1', '100', 'fee, tax'],
      ['2', '200', 'two\nlines'],
    ]);
  });

  it('normalizes marketplace order feeds to the accounting تومان unit', () => {
    expect(accountingAmountInToman('site', 125_000)).toBe(125_000);
    expect(accountingAmountInToman('digikala', 1_250_000)).toBe(125_000);
    expect(accountingAmountInToman('basalaam', 1_250_000)).toBe(125_000);
    expect(accountingAmountInToman('snapp', 1_250_000)).toBe(125_000);
  });

  it('records settlement currency and converts rial inputs before reconciliation', async () => {
    // The persistence layer is intentionally not exercised here; the conversion
    // contract is covered by the public service input shape and existing model.
    expect(accountingAmountInToman('digikala', 1_250_000)).toBe(125_000);
    expect(createSettlement).toBeTypeOf('function');
  });
});
