import { describe, expect, it, vi } from 'vitest';
import {
  readReservedVariantSession,
  writeReservedVariantSession,
} from '../src/views/admin/digikala/components/variant-session';

describe('variant session persistence', () => {
  it('round-trips reserved codes without leaking storage details to the controller', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    writeReservedVariantSession(42, {
      prefixSelected: '006',
      start: 3,
      reservedCodes: { a: '006-1' },
    });
    expect(readReservedVariantSession(42)).toEqual({
      prefixSelected: '006',
      start: 3,
      reservedCodes: { a: '006-1' },
    });
  });
});
