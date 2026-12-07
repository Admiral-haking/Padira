import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  connectMongoose: vi.fn(),
  findById: vi.fn(),
  paymentFindOne: vi.fn(),
  refundCreate: vi.fn(),
  refundFindOne: vi.fn(),
  refundAggregate: vi.fn(),
  invoiceFindOneAndUpdate: vi.fn(),
  invoiceUpdateOne: vi.fn(),
  cancelSnappPayPayment: vi.fn(),
}));

vi.mock('@/lib/mongoose', () => ({ connectMongoose: mocks.connectMongoose }));
vi.mock('@/models/orders/Invoice', () => ({
  InvoiceModel: {
    findById: mocks.findById,
    findOneAndUpdate: mocks.invoiceFindOneAndUpdate,
    updateOne: mocks.invoiceUpdateOne,
  },
}));
vi.mock('@/models/Payment', () => ({ PaymentTransactionModel: { findOne: mocks.paymentFindOne } }));
vi.mock('@/models/Refund', () => ({
  RefundModel: {
    create: mocks.refundCreate,
    findOne: mocks.refundFindOne,
    aggregate: mocks.refundAggregate,
  },
}));
vi.mock('@/services/payments/paymentService', () => ({
  cancelSnappPayPayment: mocks.cancelSnappPayPayment,
}));

import { requestInvoiceRefund, validateRefundAmount } from '@/services/accounting/refundService';

const invoiceId = '507f1f77bcf86cd799439011';

function paymentQuery(payment: unknown) {
  return { sort: vi.fn().mockResolvedValue(payment) };
}

function refundDoc(overrides: Record<string, unknown> = {}): any {
  return {
    status: 'requested',
    save: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('refund service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.connectMongoose.mockResolvedValue(undefined);
    mocks.refundAggregate.mockResolvedValue([{ amount: 0 }]);
    mocks.invoiceFindOneAndUpdate.mockResolvedValue({});
    mocks.invoiceUpdateOne.mockResolvedValue({});
  });

  it('accepts only positive safe integer amounts within the paid total', () => {
    expect(validateRefundAmount(500, 1_000)).toBe(500);
    expect(() => validateRefundAmount(0, 1_000)).toThrow('invalid_refund_amount');
    expect(() => validateRefundAmount(1.5, 1_000)).toThrow('invalid_refund_amount');
    expect(() => validateRefundAmount(1_001, 1_000)).toThrow('invalid_refund_amount');
    expect(() => validateRefundAmount(600, 1_000, 500)).toThrow('refund_exceeds_paid_amount');
  });

  it('rejects malformed or non-refundable invoices before touching payments', async () => {
    await expect(requestInvoiceRefund({ invoiceId: 'bad' })).rejects.toThrow('invalid_invoice_id');
    mocks.findById.mockResolvedValueOnce({ status: 'pending' });
    await expect(requestInvoiceRefund({ invoiceId })).rejects.toThrow('invoice_not_refundable');
    expect(mocks.paymentFindOne).not.toHaveBeenCalled();
  });

  it('requires a paid transaction and a gateway', async () => {
    mocks.findById.mockResolvedValueOnce({ _id: invoiceId, status: 'paid', grandTotal: 1_000 });
    mocks.paymentFindOne.mockReturnValueOnce(paymentQuery(null));
    await expect(requestInvoiceRefund({ invoiceId })).rejects.toThrow('paid_transaction_not_found');

    mocks.findById.mockResolvedValueOnce({ _id: invoiceId, status: 'paid', grandTotal: 1_000 });
    mocks.paymentFindOne.mockReturnValueOnce(paymentQuery({ _id: 'pay-1', gateway: ' ' }));
    await expect(requestInvoiceRefund({ invoiceId })).rejects.toThrow('refund_gateway_missing');
  });

  it('returns an existing completed refund idempotently after a duplicate key', async () => {
    const invoice = { _id: invoiceId, status: 'paid', grandTotal: 1_000 };
    const existing = { _id: 'refund-1', status: 'completed' };
    mocks.findById.mockResolvedValueOnce(invoice);
    mocks.paymentFindOne.mockReturnValueOnce(paymentQuery({ _id: 'pay-1', gateway: 'snapppay' }));
    mocks.refundCreate.mockRejectedValueOnce({ code: 11000 });
    mocks.refundFindOne.mockResolvedValueOnce(existing);

    await expect(requestInvoiceRefund({ invoiceId })).resolves.toMatchObject({
      refund: existing,
      automated: true,
      requiresManualAction: false,
      idempotent: true,
    });
    expect(mocks.cancelSnappPayPayment).not.toHaveBeenCalled();
  });

  it('marks over-refunds rejected before reserving invoice balance', async () => {
    const invoice = { _id: invoiceId, status: 'paid', grandTotal: 1_000 };
    const refund = refundDoc();
    mocks.findById.mockResolvedValueOnce(invoice);
    mocks.paymentFindOne.mockReturnValueOnce(paymentQuery({ _id: 'pay-1', gateway: 'manual' }));
    mocks.refundCreate.mockResolvedValueOnce(refund);
    mocks.refundAggregate.mockResolvedValueOnce([{ amount: 900 }]);

    await expect(requestInvoiceRefund({ invoiceId, amount: 200 })).rejects.toThrow(
      'refund_exceeds_paid_amount',
    );
    expect(refund.status).toBe('rejected');
    expect(refund.save).toHaveBeenCalledOnce();
    expect(mocks.invoiceFindOneAndUpdate).not.toHaveBeenCalled();
  });

  it('returns manual action for non-SnappPay and partial refunds', async () => {
    const invoice = { _id: invoiceId, status: 'paid', grandTotal: 1_000 };
    const refund = refundDoc();
    mocks.findById.mockResolvedValueOnce(invoice);
    mocks.paymentFindOne.mockReturnValueOnce(paymentQuery({ _id: 'pay-1', gateway: 'manual' }));
    mocks.refundCreate.mockResolvedValueOnce(refund);

    await expect(
      requestInvoiceRefund({ invoiceId, amount: 400, operation: 'partial-1' }),
    ).resolves.toMatchObject({ automated: false, requiresManualAction: true, idempotent: false });
    expect(mocks.invoiceFindOneAndUpdate).toHaveBeenCalledOnce();
    expect(refund.meta).toEqual({ requiresGatewayAction: true, partialRefund: true });
    expect(mocks.cancelSnappPayPayment).not.toHaveBeenCalled();
  });

  it('rolls back the reservation when automated SnappPay cancellation fails', async () => {
    const invoice = { _id: invoiceId, status: 'paid', grandTotal: 1_000 };
    const refund = refundDoc();
    mocks.findById.mockResolvedValueOnce(invoice);
    mocks.paymentFindOne.mockReturnValueOnce(paymentQuery({ _id: 'pay-1', gateway: 'snapppay' }));
    mocks.refundCreate.mockResolvedValueOnce(refund);
    mocks.cancelSnappPayPayment.mockResolvedValueOnce({
      ok: false,
      reason: 'gateway_down',
      code: 'E_DOWN',
    });

    await expect(requestInvoiceRefund({ invoiceId })).resolves.toMatchObject({
      automated: true,
      requiresManualAction: true,
      error: 'gateway_down',
    });
    expect(refund.status).toBe('failed');
    expect(mocks.invoiceUpdateOne).toHaveBeenCalledWith(
      { _id: invoiceId },
      { $inc: { refundReservedAmount: -1_000 } },
    );
  });

  it('completes an automated SnappPay refund and marks the invoice refunded', async () => {
    const invoice = { _id: invoiceId, status: 'paid', grandTotal: 1_000 };
    const refund = refundDoc();
    mocks.findById.mockResolvedValueOnce(invoice);
    mocks.paymentFindOne.mockReturnValueOnce(paymentQuery({ _id: 'pay-1', gateway: 'snapppay' }));
    mocks.refundCreate.mockResolvedValueOnce(refund);
    mocks.cancelSnappPayPayment.mockResolvedValueOnce({ ok: true, transactionId: 'txn-1' });

    await expect(requestInvoiceRefund({ invoiceId })).resolves.toMatchObject({
      automated: true,
      requiresManualAction: false,
      idempotent: false,
    });
    expect(refund.status).toBe('completed');
    expect(refund.gatewayRefId).toBe('txn-1');
    expect(mocks.invoiceUpdateOne).toHaveBeenCalledWith(
      { _id: invoiceId },
      { $set: { status: 'refunded', refundedAt: expect.any(Date) } },
    );
  });
});
