import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import {
  GET as getTorobActions,
  HEAD as headTorobActions,
  OPTIONS as optionsTorobActions,
} from '@/app/api/torob/v1/actions/route';
import {
  GET as getTorobOrders,
  HEAD as headTorobOrders,
  OPTIONS as optionsTorobOrders,
} from '@/app/api/torob/v1/orders/route';

const root = process.cwd();

function torobRequest(headers?: Record<string, string>): NextRequest {
  return new NextRequest(
    'https://padira.example.com/torob/v1/orders?purchase_timestamp_gt=2025-09-21T10:00:00.000000Z&limit=1000',
    {
      method: 'GET',
      headers: {
        host: 'padira.example.com',
        ...headers,
      },
    },
  );
}

describe('Torob order tracking API', () => {
  it('allows unauthenticated connectivity probes without exposing order data', async () => {
    const response = await getTorobOrders(
      new NextRequest('https://padira.example.com/torob/v1/orders', {
        method: 'GET',
        headers: { host: 'padira.example.com' },
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ success: true, data: [] });
  });

  it('allows HEAD and OPTIONS connectivity checks', async () => {
    expect((await headTorobOrders()).status).toBe(200);
    expect((await optionsTorobOrders()).status).toBe(204);
  });

  it('rejects unauthenticated requests before touching order data', async () => {
    const response = await getTorobOrders(torobRequest());
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(body).toEqual({ success: false, error: 'missing_token' });
  });

  it('requires token version 1', async () => {
    const response = await getTorobOrders(torobRequest({ 'X-Torob-Token': 'not-a-jwt' }));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({ success: false, error: 'invalid_token_version' });
  });

  it('keeps JWT validation aligned with Torob proxy requirements', async () => {
    const source = await readFile(path.join(root, 'src/app/api/torob/v1/orders/route.ts'), 'utf8');
    const auth = await readFile(path.join(root, 'src/services/torob/auth.ts'), 'utf8');

    expect(auth).toContain("requiredClaims: ['aud', 'exp', 'nbf']");
    expect(auth).toContain("req.headers.get('x-forwarded-host')");
    expect(source).toContain('TorobOrderTimeoutError');
    expect(source).toContain('isConnectivityProbe');
    expect(source).toContain('torob_order_tracking_unavailable');
    expect(source).toContain('getTorobProductPageUrl');
  });

  it('does not return orders purchased before the requested cursor', async () => {
    const source = await readFile(path.join(root, 'src/app/api/torob/v1/orders/route.ts'), 'utf8');

    expect(source).toContain('createdAt: { $gt: purchaseTimestampGt }');
    expect(source).not.toContain('updatedAt: { $gt: purchaseTimestampGt }');
  });
});

describe('Torob action tracking API', () => {
  it('allows action connectivity probes without exposing action data', async () => {
    const response = await getTorobActions(
      new NextRequest('https://padira.example.com/torob/v1/actions', {
        method: 'GET',
        headers: { host: 'padira.example.com' },
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ success: true, data: [] });
  });

  it('allows HEAD and OPTIONS action connectivity checks', async () => {
    expect((await headTorobActions()).status).toBe(200);
    expect((await optionsTorobActions()).status).toBe(204);
  });

  it('rejects unauthenticated action polling requests', async () => {
    const response = await getTorobActions(
      new NextRequest(
        'https://padira.example.com/torob/v1/actions?timestamp_gt=2025-09-21T10:00:00.000000Z&limit=1000',
        {
          method: 'GET',
          headers: { host: 'padira.example.com' },
        },
      ),
    );
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({ success: false, error: 'missing_token' });
  });
});
