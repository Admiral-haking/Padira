import { describe, expect, it, vi, beforeEach } from 'vitest';
import { Types } from 'mongoose';

const invoiceFindMock = vi.fn();
const paymentExistsMock = vi.fn();
const updateInvoiceStatusMock = vi.fn();
const logErrorLaterMock = vi.fn();
const notifyAdminMock = vi.fn();

vi.mock('@/models/orders/Invoice', () => ({
  InvoiceModel: { find: invoiceFindMock },
}));

vi.mock('@/models/Payment', () => ({
  PaymentTransactionModel: { exists: paymentExistsMock },
}));

vi.mock('@/services/orders/invoiceService', () => ({
  updateInvoiceStatus: updateInvoiceStatusMock,
}));

vi.mock('@/observability/error-log', () => ({
  logErrorLater: logErrorLaterMock,
}));

vi.mock('@/services/notifications/admin-inventory-alert', () => ({
  notifyAdminInventoryAlertLater: notifyAdminMock,
}));

const { runAbandonedCheckoutSweep } = await import('@/services/orders/abandoned-checkout-sweep');

function invoice(number: string, minutesOld: number) {
  return {
    _id: new Types.ObjectId(),
    number,
    grandTotal: 250_000,
    createdAt: new Date(Date.now() - minutesOld * 60_000),
  };
}

function findChain(invoices: unknown[]) {
  return {
    sort: vi.fn().mockReturnValue({
      limit: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(invoices),
      }),
    }),
  };
}

describe('abandoned checkout sweep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    paymentExistsMock.mockReturnValue({ exec: vi.fn().mockResolvedValue(null) });
    updateInvoiceStatusMock.mockResolvedValue({ ok: true, invoice: {} });
  });

  it('cancels stale pending invoices so their stock returns to the sellable pool', async () => {
    invoiceFindMock.mockReturnValue(findChain([invoice('INV-1', 90), invoice('INV-2', 60)]));

    const result = await runAbandonedCheckoutSweep();

    expect(result.released).toBe(2);
    expect(result.skipped).toBe(0);
    expect(updateInvoiceStatusMock).toHaveBeenCalledTimes(2);
    expect(updateInvoiceStatusMock.mock.calls.every((call) => call[1] === 'canceled')).toBe(true);
    expect(notifyAdminMock).toHaveBeenCalledTimes(1);
  });

  it('never cancels an invoice that already has a settled payment', async () => {
    invoiceFindMock.mockReturnValue(findChain([invoice('INV-3', 120)]));
    paymentExistsMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({ _id: new Types.ObjectId() }),
    });

    const result = await runAbandonedCheckoutSweep();

    expect(result.released).toBe(0);
    expect(result.skipped).toBe(1);
    expect(result.rows[0].reason).toBe('settled_payment_exists');
    expect(updateInvoiceStatusMock).not.toHaveBeenCalled();
    expect(notifyAdminMock).not.toHaveBeenCalled();
  });

  it('records a failed cancellation instead of throwing the whole sweep away', async () => {
    invoiceFindMock.mockReturnValue(findChain([invoice('INV-4', 45), invoice('INV-5', 45)]));
    updateInvoiceStatusMock
      .mockResolvedValueOnce({ ok: false, reason: 'invoice_frozen' })
      .mockResolvedValueOnce({ ok: true, invoice: {} });

    const result = await runAbandonedCheckoutSweep();

    expect(result.released).toBe(1);
    expect(result.rows[0]).toMatchObject({ released: false, reason: 'invoice_frozen' });
    expect(result.rows[1].released).toBe(true);
  });
});
