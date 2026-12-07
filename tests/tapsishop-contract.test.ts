import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

import { isTapsiShopAuthorizationValid } from '@/tapsishop/auth';
import {
  parseTapsiWebhookPayload,
  summarizeTapsiProductUpdate,
  TapsiProductUpdateRequestSchema,
} from '@/tapsishop/contracts';

describe('Tapsi Shop contracts', () => {
  it('verifies the webhook token without accepting a different value', () => {
    expect(isTapsiShopAuthorizationValid('secret-token', 'secret-token')).toBe(true);
    expect(isTapsiShopAuthorizationValid('secret-token', 'different-token')).toBe(false);
    expect(isTapsiShopAuthorizationValid(null, 'secret-token')).toBe(false);
  });

  it('creates a stable event identity and strips webhook PII', () => {
    const event = parseTapsiWebhookPayload({
      orderDetail: {
        orderId: 'order-1',
        orderNumber: '1001',
        changeType: 1,
        customerMobile: '09120000000',
        deliveryAddress: 'private address',
      },
      items: [
        {
          requestId: 'request-1',
          productId: 'SKU-1',
          quantity: 1,
          changeType: 1,
          finalPrice: 1000,
          originalPrice: 1200,
          customerNationalCode: 'private',
        },
      ],
    });

    expect(event.eventName).toBe('order.created');
    expect(event.eventId).toContain('request-1');
    expect(JSON.stringify(event.payload)).not.toContain('09120000000');
    expect(JSON.stringify(event.payload)).not.toContain('private address');
    expect(event.payload.items).toHaveLength(1);
  });

  it('keeps the provider success contract explicit for webhook responses', () => {
    const route = readFileSync('src/app/api/tapsishop/webhook/route.ts', 'utf8');
    expect(route).toContain('succeed: true');
  });

  it('does not call an HTTP 200 with rejected rows verified', () => {
    const request = {
      id: 'SKU-1',
      stock: 2,
      price: 1000,
      specialprice: 800,
      referenceCode: 'ref-1',
    };
    const parsed = TapsiProductUpdateRequestSchema.safeParse({
      products: [request],
      confirm: true,
    });
    expect(parsed.success).toBe(true);
    const result = summarizeTapsiProductUpdate([request], {
      success: true,
      data: {
        status: true,
        data: [
          {
            sku: 'SKU-1',
            status: false,
            referenceCode: 'ref-1',
            currentOriginalPrice: 1000,
            currentFinalPrice: 1000,
            currentOnHandQuantity: 1,
            messages: ['rejected'],
          },
        ],
      },
    });
    expect(result.businessStatus).toBe('failed');
    expect(result.results[0]?.readbackVerified).toBe(false);
  });

  it('requires explicit confirmation and a reference code for product updates', () => {
    const result = TapsiProductUpdateRequestSchema.safeParse({
      products: [{ id: 'SKU-1', stock: 1, price: 1000 }],
      confirm: false,
    });
    expect(result.success).toBe(false);
  });
});
