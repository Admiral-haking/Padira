import { describe, expect, it } from 'vitest';

import { getTorobTokenVersion } from '@/services/torob/auth';

describe('Torob token version header compatibility', () => {
  it('accepts the documented C-prefixed header', () => {
    expect(getTorobTokenVersion(new Headers({ 'C-Torob-Token-Version': '1' }))).toBe('1');
  });

  it('keeps accepting the legacy X-prefixed header', () => {
    expect(getTorobTokenVersion(new Headers({ 'X-Torob-Token-Version': '1' }))).toBe('1');
  });

  it('rejects conflicting header values instead of choosing one', () => {
    expect(
      getTorobTokenVersion(
        new Headers({
          'C-Torob-Token-Version': '1',
          'X-Torob-Token-Version': '2',
        }),
      ),
    ).toBeNull();
  });
});
