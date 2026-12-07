import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { POST as postRecEvents } from '@/app/api/cart/suggestions/events/route';

function eventsRequest(body: unknown, origin = 'https://padira.example.com'): NextRequest {
  return new NextRequest('https://padira.example.com/api/cart/suggestions/events', {
    method: 'POST',
    headers: {
      host: 'padira.example.com',
      origin,
      'content-type': 'application/json',
      'user-agent': 'vitest',
      'x-forwarded-for': '203.0.113.20',
    },
    body: JSON.stringify(body),
  });
}

describe('cart recommendation events API', () => {
  it('rejects cross-origin writes', async () => {
    const response = await postRecEvents(eventsRequest({ events: [] }, 'https://evil.example'));
    expect(response.status).toBe(403);
  });

  it('rejects an empty events list before touching the database', async () => {
    const response = await postRecEvents(eventsRequest({ events: [] }));
    expect(response.status).toBe(400);
  });

  it('rejects malformed events before touching the database', async () => {
    const response = await postRecEvents(
      eventsRequest({
        events: [{ source: 'cart', event: 'impression', algo: 'bogus', productId: 'not-an-id' }],
      }),
    );
    expect(response.status).toBe(400);
  });
});
