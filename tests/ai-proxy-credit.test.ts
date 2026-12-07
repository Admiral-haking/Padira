import { describe, expect, it } from 'vitest';

import { isAiCreditError } from '@/utils/ai-proxy';

describe('isAiCreditError', () => {
  it('flags 402 Payment Required (out of credit)', () => {
    expect(isAiCreditError(Object.assign(new Error('x'), { status: 402 }))).toBe(true);
  });

  it('flags 401 Unauthorized (bad/expired key)', () => {
    expect(isAiCreditError(Object.assign(new Error('x'), { status: 401 }))).toBe(true);
  });

  it('does not flag transient/server errors that retry should handle', () => {
    expect(isAiCreditError(Object.assign(new Error('x'), { status: 500 }))).toBe(false);
    expect(isAiCreditError(Object.assign(new Error('x'), { status: 429 }))).toBe(false);
    expect(isAiCreditError(Object.assign(new Error('x'), { status: 400 }))).toBe(false);
  });

  it('is false for errors without a status (network/parse)', () => {
    expect(isAiCreditError(new Error('socket hang up'))).toBe(false);
    expect(isAiCreditError(undefined)).toBe(false);
    expect(isAiCreditError(null)).toBe(false);
    expect(isAiCreditError('402')).toBe(false);
  });
});
