import { describe, expect, it } from 'vitest';
import { resolveDigikalaTransferSiteBaseUrl } from '@/services/digikala/transfer-job-payload';

describe('Digikala transfer callback URL', () => {
  it('does not propagate stale localhost worker ports into transfer jobs', () => {
    expect(
      resolveDigikalaTransferSiteBaseUrl('https://padira.example.com', 'http://127.0.0.1:301'),
    ).toBe('https://padira.example.com');
    expect(
      resolveDigikalaTransferSiteBaseUrl('https://padira.example.com', 'http://localhost:3010'),
    ).toBe('https://padira.example.com');
  });

  it('keeps a configured public site URL', () => {
    expect(
      resolveDigikalaTransferSiteBaseUrl('https://request.example', 'https://padira.example.com/'),
    ).toBe('https://padira.example.com');
  });

  it('fails closed when both origins use retired loopback ports', () => {
    expect(resolveDigikalaTransferSiteBaseUrl('http://127.0.0.1:301', '')).toBe('');
  });
});
