import { describe, expect, it } from 'vitest';
import { maskCredential } from '@/views/admin/digikala/components/marketplace-credentials-dialog';

describe('marketplace credential dialog safety helpers', () => {
  it('never exposes a complete credential in the review value', () => {
    const masked = maskCredential('super-secret-token');
    expect(masked).toContain('••••');
    expect(masked).not.toContain('super-secret-token');
  });

  it('handles empty and short credentials without leaking them', () => {
    expect(maskCredential('')).toBe('وارد نشده');
    expect(maskCredential('abc')).toBe('••••••');
    expect(maskCredential('abcdef')).toBe('••••••');
  });
});
