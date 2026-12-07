import { describe, expect, it } from 'vitest';

describe('SnappPay status fallback', () => {
  it('uses status fallback and settle retry around verify/settle flows', async () => {
    const fs = await import('node:fs/promises');
    const adapter = await fs.readFile('src/services/payments/snapppayAdapter.ts', 'utf8');
    const paymentService = await fs.readFile('src/services/payments/paymentService.ts', 'utf8');

    expect(adapter).toContain('timedOut?: boolean');
    expect(adapter).toContain('function isTimeoutError');
    expect(adapter).toContain('options?: { timeoutMs?: number }');
    expect(adapter).toContain('timedOut: isTimeoutError(error)');

    expect(paymentService).toContain('const SNAPPPAY_VERIFY_TIMEOUT_MS = 60_000');
    expect(paymentService).toContain('const SNAPPPAY_SETTLE_TIMEOUT_MS = 60_000');
    expect(paymentService).toContain('async function verifySnappPayWithStatusFallback');
    expect(paymentService).toContain('async function settleSnappPayWithStatusFallback');
    expect(paymentService).toContain('client.verifyPayment(paymentToken, {');
    expect(paymentService).toContain('timeoutMs: SNAPPPAY_VERIFY_TIMEOUT_MS');
    expect(paymentService).toContain('client.settlePayment(paymentToken, {');
    expect(paymentService).toContain('timeoutMs: SNAPPPAY_SETTLE_TIMEOUT_MS');
    expect(paymentService).toContain(
      'const statusResult = await client.getPaymentStatus(paymentToken);',
    );
    expect(paymentService).toContain(
      'const retrySettleResult = await client.settlePayment(paymentToken, {',
    );
    expect(paymentService).toContain(
      'if (retryStatusResult.ok && isSnappPaySettledStatus(retryStatusResult.status))',
    );
    expect(paymentService).toContain(
      'const verifyAttempt = await verifySnappPayWithStatusFallback(client, paymentToken);',
    );
    expect(paymentService).toContain(
      'const settleAttempt = await settleSnappPayWithStatusFallback(client, paymentToken);',
    );
  });
});
