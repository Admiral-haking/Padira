import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/models/basalaam/variants', () => ({ default: { find: vi.fn() } }));
vi.mock('@/observability/error-log', () => ({ logErrorLater: vi.fn() }));
vi.mock('@/services/sync/service-stock', () => ({ syncVariantStockById: vi.fn() }));
vi.mock('@/services/basalaam/core', () => ({ bslGetProduct: vi.fn() }));
vi.mock('@/services/settings/vendorService', () => ({ getVendors: vi.fn() }));

import {
  classifyBasalamEvent,
  extractProductIds,
  handleBasalamStockEvent,
  isDuplicateEvent,
  readBasalamProductSnapshot,
  verifyBasalamWebhook,
} from '@/services/basalaam/webhook-events';
import BslVariantModel from '@/models/basalaam/variants';
import { syncVariantStockById } from '@/services/sync/service-stock';
import { bslGetProduct } from '@/services/basalaam/core';
import { getVendors } from '@/services/settings/vendorService';

const SECRET = 'topsecret-value';

describe('Basalam webhook authenticity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.BSL_WEBHOOK_SECRET = SECRET;
  });
  afterEach(() => {
    delete process.env.BSL_WEBHOOK_SECRET;
  });

  it('accepts the shared secret echoed in a header', () => {
    expect(verifyBasalamWebhook({ rawBody: '{}', secretHeader: SECRET })).toEqual({
      configured: true,
      trusted: true,
    });
  });

  it('accepts a correct HMAC of the raw body', () => {
    const rawBody = '{"event":"stock.changed"}';
    const signature = createHmac('sha256', SECRET).update(rawBody, 'utf8').digest('hex');
    expect(verifyBasalamWebhook({ rawBody, signatureHeader: `sha256=${signature}` })).toMatchObject(
      {
        trusted: true,
      },
    );
  });

  it('rejects a wrong secret, a wrong signature, and a signature over different bytes', () => {
    const rawBody = '{"event":"stock.changed"}';
    const signature = createHmac('sha256', SECRET).update(rawBody, 'utf8').digest('hex');
    expect(verifyBasalamWebhook({ rawBody, secretHeader: 'nope' }).trusted).toBe(false);
    expect(verifyBasalamWebhook({ rawBody, signatureHeader: 'deadbeef' }).trusted).toBe(false);
    expect(
      verifyBasalamWebhook({ rawBody: '{"event":"other"}', signatureHeader: signature }).trusted,
    ).toBe(false);
  });

  it('reports "not configured" when no secret is set, and refuses to trust', () => {
    delete process.env.BSL_WEBHOOK_SECRET;
    // The receiver keys its "may I do work" decision on this, so an unset secret
    // must never read as trusted — that was the open-to-the-internet behaviour.
    expect(verifyBasalamWebhook({ rawBody: '{}', secretHeader: 'anything' })).toEqual({
      configured: false,
      trusted: false,
    });
  });
});

describe('Basalam event classification', () => {
  it('routes order, stock and chat events by meaning, not by a guessed id', () => {
    expect(classifyBasalamEvent('ORDER_CREATED')).toBe('order');
    expect(classifyBasalamEvent('vendor.parcel.updated')).toBe('order');
    expect(classifyBasalamEvent('PRODUCT_STOCK_CHANGED')).toBe('stock');
    expect(classifyBasalamEvent('product.variation.updated')).toBe('stock');
    expect(classifyBasalamEvent('CHAT_RECEIVED_MESSAGE')).toBe('chat');
    expect(classifyBasalamEvent('SOMETHING_ELSE')).toBe('unknown');
  });
});

describe('Basalam product id extraction', () => {
  it('finds product ids at any nesting depth, including arrays', () => {
    expect(
      extractProductIds({ data: { items: [{ product_id: 11 }, { productId: 12 }] } }).sort(),
    ).toEqual([11, 12]);
  });

  it('ignores a bare `id`, which is as likely to be the event id as the product', () => {
    expect(extractProductIds({ id: 999, data: { product_id: 5 } })).toEqual([5]);
  });

  it('deduplicates ids and ignores non-positive or non-numeric values', () => {
    expect(
      extractProductIds({
        items: [
          { product_id: '7' },
          { productId: 7.9 },
          { productid: 0 },
          { product_id: -4 },
          { product_id: 'unknown' },
        ],
      }),
    ).toEqual([7]);
  });
});

describe('Basalam stock webhook handling', () => {
  it('observes each unique linked variant without mutating Basalam', async () => {
    vi.mocked(BslVariantModel.find).mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue([
        { variantId: 'variant-a', bslProductId: 11 },
        { variantId: 'variant-a', bslProductId: 11 },
        { variantId: 'variant-b', bslProductId: 12 },
      ]),
    } as any);
    vi.mocked(syncVariantStockById).mockResolvedValue(undefined);

    await expect(
      handleBasalamStockEvent({ data: [{ product_id: 11 }, { productId: 12 }] }),
    ).resolves.toEqual({
      products: 2,
      variantsObserved: 2,
      variantsPushed: 0,
      mutationMode: 'observe',
    });
    expect(syncVariantStockById).not.toHaveBeenCalled();
  });

  it('does not start an automatic push for any affected variant', async () => {
    vi.mocked(BslVariantModel.find).mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue([
        { variantId: 'variant-fails', bslProductId: 20 },
        { variantId: 'variant-ok', bslProductId: 20 },
      ]),
    } as any);
    vi.mocked(syncVariantStockById)
      .mockRejectedValueOnce(new Error('marketplace unavailable'))
      .mockResolvedValueOnce(undefined);

    await expect(handleBasalamStockEvent({ product_id: 20 })).resolves.toEqual({
      products: 1,
      variantsObserved: 2,
      variantsPushed: 0,
      mutationMode: 'observe',
    });
    expect(syncVariantStockById).not.toHaveBeenCalled();
  });

  it('returns no work for payloads without a product id', async () => {
    await expect(handleBasalamStockEvent({ event: 'stock.changed' })).resolves.toEqual({
      products: 0,
      variantsObserved: 0,
      variantsPushed: 0,
      mutationMode: 'observe',
    });
  });
});

describe('Basalam product snapshot', () => {
  it('uses the configured vendor and returns null when no vendor is configured', async () => {
    vi.mocked(getVendors).mockResolvedValueOnce([]);
    await expect(readBasalamProductSnapshot(123)).resolves.toBeNull();

    vi.mocked(getVendors).mockResolvedValueOnce(['vendor-1'] as any);
    vi.mocked(bslGetProduct).mockResolvedValueOnce({ id: 123 } as any);
    await expect(readBasalamProductSnapshot(123)).resolves.toEqual({ id: 123 });
    expect(bslGetProduct).toHaveBeenCalledWith('vendor-1', 123);
  });
});

describe('Basalam webhook dedupe', () => {
  it('collapses retries of the same event inside the window', () => {
    const now = Date.now();
    expect(isDuplicateEvent('order:abc', now)).toBe(false);
    expect(isDuplicateEvent('order:abc', now + 1_000)).toBe(true);
    // Basalam retries until it sees a 2xx; without this each retry started
    // another full vendor order sync against an API that rate-limits at 429.
    expect(isDuplicateEvent('order:abc', now + 120_000)).toBe(false);
  });
});
