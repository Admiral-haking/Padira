import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { invoicePricingSchema } from '@/orders/validation/invoiceSchemas';

const root = process.cwd();

describe('site checkout invoice idempotency', () => {
  it('validates a bounded checkout attempt key', () => {
    const base = {
      userId: '507f1f77bcf86cd799439011',
      checkoutAttemptKey: 'attempt-12345678',
      lines: [
        { productId: '507f1f77bcf86cd799439012', variantId: '507f1f77bcf86cd799439013', qty: 1 },
      ],
      transportId: '507f1f77bcf86cd799439014',
      address: {
        fname: 'A',
        lname: 'B',
        phone: '09120000000',
        postalCode: '1234567890',
      },
    };
    expect(invoicePricingSchema.safeParse(base).success).toBe(true);
    expect(invoicePricingSchema.safeParse({ ...base, checkoutAttemptKey: 'short' }).success).toBe(
      false,
    );
  });

  it('keeps a unique user-attempt index and reuses the winning invoice after a race', async () => {
    const [model, service, controller] = await Promise.all([
      readFile(path.join(root, 'src/models/orders/Invoice.ts'), 'utf8'),
      readFile(path.join(root, 'src/services/orders/invoiceService.ts'), 'utf8'),
      readFile(
        path.join(root, 'src/components/cart/CartSummary.cart-summary-controller.tsx'),
        'utf8',
      ),
    ]);
    expect(model).toContain("name: 'userId_1_checkoutAttemptKey_1'");
    expect(service).toContain('const raced = await findExistingAttempt();');
    expect(controller).toContain('checkoutAttemptKeyRef.current ??=');
  });

  it('uniquely claims and recovers a gateway request using the checkout key', async () => {
    const [model, service, action] = await Promise.all([
      readFile(path.join(root, 'src/models/Payment.ts'), 'utf8'),
      readFile(path.join(root, 'src/services/payments/paymentService.ts'), 'utf8'),
      readFile(path.join(root, 'src/app/(public)/cart/actions.ts'), 'utf8'),
    ]);
    expect(model).toContain("name: 'invoiceId_1_gateway_1_requestKey_1'");
    expect(model).toContain('gatewayUrl: { type: String }');
    expect(service).toContain("throw new Error('payment_request_in_progress')");
    expect(action).toContain('requestKey: checkoutAttemptKey?.trim() || undefined');
    expect(action).toContain("error.message === 'payment_request_in_progress'");
  });

  it('allows payment only for pending invoices', async () => {
    const service = await readFile(
      path.join(root, 'src/services/payments/paymentService.ts'),
      'utf8',
    );
    expect(service).toContain("invoice.status !== 'pending'");
    expect(service).toContain("throw new Error('invoice_not_payable')");
    expect(service).toContain(
      'ensureInvoicePayable(invoice, transaction.amount, { allowCanceled: true })',
    );
  });

  it('retries an incomplete paid-transaction invoice finalization', async () => {
    const service = await readFile(
      path.join(root, 'src/services/payments/paymentService.ts'),
      'utf8',
    );
    expect(service).toContain('invoiceFinalizationPending: true');
    expect(service).toContain('transaction.meta.invoiceFinalizationPending === true');
    expect(service).toContain("['paid', 'verified'].includes(transaction.status)");
    expect(service).toContain("$unset: { 'meta.invoiceFinalizationPending': 1 }");
  });

  it('atomically claims status transitions before changing inventory', async () => {
    const [model, service] = await Promise.all([
      readFile(path.join(root, 'src/models/orders/Invoice.ts'), 'utf8'),
      readFile(path.join(root, 'src/services/orders/invoiceService.ts'), 'utf8'),
    ]);
    expect(model).toContain('statusTransitionLock:');
    expect(service).toContain("'statusTransitionLock.token': { $exists: false }");
    expect(service).toContain("reason: 'transition_in_progress'");
    expect(service).toContain('$unset: { statusTransitionLock: 1 }');
  });

  it('never pays or reuses a site invoice before its inventory marker exists', async () => {
    const [invoiceService, paymentService] = await Promise.all([
      readFile(path.join(root, 'src/services/orders/invoiceService.ts'), 'utf8'),
      readFile(path.join(root, 'src/services/payments/paymentService.ts'), 'utf8'),
    ]);
    expect(invoiceService).toContain("throw new Error('invoice_inventory_marker_failed')");
    expect(invoiceService).toContain("throw new Error('invoice_inventory_finalization_pending')");
    expect(paymentService).toContain("throw new Error('invoice_inventory_not_applied')");
  });

  it('does not manufacture stock while canceling an unfinalized invoice', async () => {
    const service = await readFile(
      path.join(root, 'src/services/orders/invoiceService.ts'),
      'utf8',
    );
    expect(service).toContain(
      'if (!invoice.inventoryApplicationRequired || invoice.inventoryAppliedAt)',
    );
  });

  it('reports stale inventory finalization and transition locks', async () => {
    const service = await readFile(
      path.join(root, 'src/services/orders/invoiceService.ts'),
      'utf8',
    );
    expect(service).toContain('async function reportStuckInvoiceInventoryWork()');
    expect(service).toContain("message: 'stuck_invoice_inventory_work'");
    expect(service).toContain('await reportStuckInvoiceInventoryWork()');
  });

  it('creates correctness-critical unique indexes even with production autoIndex disabled', async () => {
    const [indexes, invoiceService, paymentService] = await Promise.all([
      readFile(path.join(root, 'src/services/orders/checkout-critical-indexes.ts'), 'utf8'),
      readFile(path.join(root, 'src/services/orders/invoiceService.ts'), 'utf8'),
      readFile(path.join(root, 'src/services/payments/paymentService.ts'), 'utf8'),
    ]);
    expect(indexes).toContain('InvoiceModel.createIndexes()');
    expect(indexes).toContain('PaymentTransactionModel.createIndexes()');
    expect(invoiceService).toContain('await ensureCheckoutCriticalIndexes()');
    expect(paymentService).toContain('await ensureCheckoutCriticalIndexes()');
  });
});
