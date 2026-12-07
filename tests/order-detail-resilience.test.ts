import { describe, expect, it } from 'vitest';

import { serializeInvoice } from '@/views/admin/orders/detail-helpers';

describe('admin order detail resilience', () => {
  it('does not crash on legacy invoices with invalid date values', () => {
    expect(() =>
      serializeInvoice({
        _id: 'invoice-1',
        number: '1001',
        createdAt: 'not-a-date',
        updatedAt: 'also-not-a-date',
        lines: [],
      }),
    ).not.toThrow();
  });

  it('keeps valid invoice dates unchanged', () => {
    const invoice = serializeInvoice({
      _id: 'invoice-2',
      number: '1002',
      createdAt: '2026-11-04T10:00:00.000Z',
      updatedAt: '2026-11-04T11:00:00.000Z',
      lines: [],
    });

    expect(invoice.createdAt).toBe('2026-11-04T10:00:00.000Z');
    expect(invoice.updatedAt).toBe('2026-11-04T11:00:00.000Z');
  });

  it('does not crash on malformed legacy progress timestamps', () => {
    expect(() =>
      serializeInvoice({
        _id: 'invoice-progress-1',
        number: '1003',
        lines: [],
        progress: {
          current: 'in-progress',
          inProgressAt: 'not-a-date',
          packagedPostedAt: 'also-not-a-date',
          orderFinishedAt: 'still-not-a-date',
        },
      }),
    ).not.toThrow();
  });
});
