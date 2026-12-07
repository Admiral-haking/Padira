import { describe, expect, it } from 'vitest';
import {
  SNAPP_CONNECTION_RESPONSE_HEADERS,
  snappConnectionFetchUrl,
} from '@/snapp/connection-cache';

describe('Snapp connection freshness', () => {
  it('uses a cache-busting URL for an explicit connection refresh', () => {
    expect(snappConnectionFetchUrl(1700000000000)).toBe('/api/snapp?refresh=1700000000000');
  });

  it('marks the connection response private and non-cacheable', () => {
    expect(SNAPP_CONNECTION_RESPONSE_HEADERS).toEqual({
      'Cache-Control': 'private, no-store',
      Vary: 'Cookie',
    });
  });
});
