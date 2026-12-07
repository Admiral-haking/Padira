import { describe, expect, it } from 'vitest';
import {
  nonnegativeWmsQuantitySchema,
  nonzeroWmsQuantitySchema,
  positiveWmsQuantitySchema,
} from '@/services/wms/quantity-schema';

describe('WMS quantity request schemas', () => {
  it('coerces and preserves supported weighted quantities', () => {
    expect(positiveWmsQuantitySchema.parse('0.5')).toBe(0.5);
    expect(nonzeroWmsQuantitySchema.parse('-1.125')).toBe(-1.125);
    expect(nonnegativeWmsQuantitySchema.parse('0')).toBe(0);
  });

  it('rejects unsupported precision without silently rounding', () => {
    expect(positiveWmsQuantitySchema.safeParse(0.1234).success).toBe(false);
    expect(nonzeroWmsQuantitySchema.safeParse(-0.1234).success).toBe(false);
  });

  it('rejects non-finite and invalid signs', () => {
    expect(positiveWmsQuantitySchema.safeParse(Number.POSITIVE_INFINITY).success).toBe(false);
    expect(positiveWmsQuantitySchema.safeParse(0).success).toBe(false);
    expect(nonnegativeWmsQuantitySchema.safeParse(-0.5).success).toBe(false);
    expect(nonzeroWmsQuantitySchema.safeParse(0).success).toBe(false);
  });
});
