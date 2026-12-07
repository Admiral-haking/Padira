import { describe, expect, it } from 'vitest';
import { classifyDigikalaError } from '@/services/digikala/error-classifier';
describe('Digikala error classifier', () => {
  it('does not retry permanent validation/auth failures', () => {
    expect(
      classifyDigikalaError({ statusCode: 400, message: 'variant_photo validation failed' }),
    ).toMatchObject({ category: 'validation', retryable: false });
    expect(classifyDigikalaError({ statusCode: 401, message: 'Unauthorized' })).toMatchObject({
      category: 'auth',
      retryable: false,
    });
  });
  it('retries temporary upstream failures and marks reconciliation', () => {
    expect(classifyDigikalaError({ statusCode: 504, message: 'timeout' })).toMatchObject({
      category: 'upstream',
      retryable: true,
      nextAction: 'retry_with_backoff',
    });
    expect(classifyDigikalaError({ message: 'readback_mismatch' })).toMatchObject({
      category: 'readback_mismatch',
      nextAction: 'reconcile',
    });
  });
});
