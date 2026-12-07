import { describe, expect, it, vi } from 'vitest';
import {
  isRecord,
  readBoolean,
  readFiniteNumber,
  rialToToman,
  tomanToRial,
} from '@/services/payments/paymentUtils';

describe('payment utility boundaries', () => {
  it('converts integer money without allowing negative values', () => {
    expect(tomanToRial(12_345)).toBe(123_450);
    expect(tomanToRial(12_345.9)).toBe(123_450);
    expect(tomanToRial(-500)).toBe(0);
    expect(rialToToman(123_459)).toBe(12_345);
    expect(rialToToman(-1)).toBe(0);
  });

  it.each([
    [123, 123],
    [' 1,234,567 ', 1_234_567],
    ['-10', -10],
    [Infinity, null],
    [NaN, null],
    ['', null],
    ['not-a-number', null],
    [null, null],
  ])('reads finite numeric input %p as %p', (input, expected) => {
    expect(readFiniteNumber(input)).toBe(expected);
  });

  it.each([
    [true, false, true],
    [false, true, false],
    [' TRUE ', false, true],
    ['false', true, false],
    ['yes', true, true],
    [null, false, false],
  ])('reads boolean input %p with fallback %p', (input, fallback, expected) => {
    expect(readBoolean(input, fallback)).toBe(expected);
  });

  it('distinguishes plain records from arrays, null and class instances', () => {
    expect(isRecord({ amount: 1 })).toBe(true);
    expect(isRecord(Object.create(null))).toBe(true);
    expect(isRecord([])).toBe(false);
    expect(isRecord(null)).toBe(false);
    expect(isRecord(new Date())).toBe(true);
    expect(isRecord('object')).toBe(false);
  });

  it('resolves delay asynchronously without blocking the caller', async () => {
    vi.useFakeTimers();
    const { delay } = await import('@/services/payments/paymentUtils');
    let settled = false;
    const pending = delay(250).then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(249);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(settled).toBe(true);
    vi.useRealTimers();
  });
});
