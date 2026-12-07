import { describe, expect, it, vi } from 'vitest';

vi.mock('@/services/http/client', () => ({
  Get: vi.fn(() => new Promise(() => {})),
}));

describe('Digikala variant loading boundaries', () => {
  it('exposes the shared timeout error from the loading service', async () => {
    vi.useFakeTimers();
    const { loadDigikalaVariants } =
      await import('@/views/admin/digikala/components/variant-loading');
    const pending = loadDigikalaVariants(123, 'vendor', 1000);
    vi.advanceTimersByTime(1000);
    await expect(pending).rejects.toThrow('digikala_variants_timeout');
    vi.useRealTimers();
  });
});
