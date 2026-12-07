import { describe, expect, it } from 'vitest';
import {
  formatDigikalaTransferDiagnostic,
  formatTransferObservedValue,
} from '@/services/digikala/transfer-diagnostic';

describe('Digikala transfer diagnostic', () => {
  it('does not label a read-back timeout with HTTP 200', () => {
    const message = formatDigikalaTransferDiagnostic({
      message: 'نتیجه قطعی نیست',
      code: 'TIMEOUT',
      status: 200,
      readbackVerified: false,
    });

    expect(message).toContain('نتیجه read-back قطعی نیست');
    expect(message).toContain('دسته: TIMEOUT');
    expect(message).not.toContain('HTTP 200');
  });

  it('keeps real upstream HTTP failures visible', () => {
    expect(
      formatDigikalaTransferDiagnostic({
        message: 'خطای upstream',
        code: 'UPSTREAM_5XX',
        status: 504,
        readbackVerified: false,
      }),
    ).toContain('HTTP 504');
  });

  it('does not rewrite an upstream 503 as a validation-like 422', () => {
    const message = formatDigikalaTransferDiagnostic({
      message: 'خطای داخلی upstream',
      code: 'UPSTREAM_5XX',
      status: 503,
      readbackVerified: false,
    });
    expect(message).toContain('HTTP 503');
    expect(message).not.toContain('HTTP 422');
  });

  it('renders missing read-back values as an explicit unavailable state', () => {
    expect(formatTransferObservedValue(undefined)).toBe('دریافت نشد');
    expect(formatTransferObservedValue(null)).toBe('دریافت نشد');
  });
});
