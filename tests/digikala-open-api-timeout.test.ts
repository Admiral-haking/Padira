import { describe, expect, it } from 'vitest';

import { getDigikalaReadTimeoutMs } from '@/services/digikala/open-api';

describe('Digikala read timeout', () => {
  it('uses a 60 second default for slow seller read-back requests', () => {
    expect(getDigikalaReadTimeoutMs(undefined)).toBe(60_000);
  });

  it('preserves an explicit positive environment timeout', () => {
    expect(getDigikalaReadTimeoutMs('45000')).toBe(45_000);
  });
});
