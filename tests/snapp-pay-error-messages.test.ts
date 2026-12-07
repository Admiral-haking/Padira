import { describe, expect, it } from 'vitest';
import { resolveSnappPayMutationError } from '../src/views/admin/orders/snapp-pay-error-messages';

describe('SnappPay mutation error messages', () => {
  it('maps provider codes to actionable Persian messages', () => {
    expect(resolveSnappPayMutationError('snapppay_update_failed', 1053)).toContain('درخواست قبلی');
    expect(resolveSnappPayMutationError('snapppay_update_failed', 1042)).toContain('کمتر یا مساوی');
  });

  it('keeps unknown status errors safe and generic', () => {
    expect(resolveSnappPayMutationError('transaction_status_pending')).toBe(
      'وضعیت فعلی تراکنش اجازه این عملیات را نمی‌دهد.',
    );
  });
});
