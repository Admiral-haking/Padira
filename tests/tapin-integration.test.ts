import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TapinError, tapinRequest, tapinRetryDelayMs } from '@/services/tapin/client';
import { isTapinSyncCandidateDue, tapinSyncBackoffMs } from '@/services/tapin/sync';
import { hasTapinShipmentEditConfiguration, invoiceToTapin } from '@/services/tapin/invoice';
import {
  resolveTapinInsurance,
  resolveTapinPayType,
  resolveTapinPrePaidPrice,
} from '@/services/tapin/payment';
import { tapinShopInputSchema } from '@/services/tapin/shop-validation';
import { TAPIN_STATUS_LABELS } from '@/services/tapin/statuses';
import { tapinInvoiceRequestSchema } from '@/services/tapin/validation';
import { listTapinCustomers } from '@/services/tapin/orders';

const { axiosRequestMock } = vi.hoisted(() => ({ axiosRequestMock: vi.fn() }));
vi.mock('@/utils/axios-request', () => ({ axiosRequest: axiosRequestMock }));

const originalToken = process.env.TAPIN_WEBSERVICE_TOKEN;
const originalShop = process.env.TAPIN_SHOP_ID;

afterEach(() => {
  axiosRequestMock.mockReset();
  process.env.TAPIN_WEBSERVICE_TOKEN = originalToken;
  process.env.TAPIN_SHOP_ID = originalShop;
});

describe('Tapin integration', () => {
  it('accepts documented order_type=0 when editing a shipment', () => {
    expect(
      hasTapinShipmentEditConfiguration({ provinceCode: 1, cityCode: 2, boxId: 3, orderType: 0 }),
    ).toBe(true);
    expect(hasTapinShipmentEditConfiguration({ provinceCode: 1, cityCode: 2, boxId: 3 })).toBe(
      false,
    );
  });
  it('resolves deferred shipping and never sends COD prepayment for it', () => {
    expect(resolveTapinPayType({ shippingPaymentMethod: 'on_delivery' })).toBe(2);
    expect(resolveTapinPrePaidPrice(2, 1250000)).toBe(0);
    expect(resolveTapinInsurance(2, true)).toBe(false);
    expect(resolveTapinInsurance(0, true)).toBe(false);
    expect(resolveTapinInsurance(1, true)).toBe(true);
    expect(resolveTapinPayType({ shippingPaymentMethod: 'online' })).toBe(1);
    expect(resolveTapinPrePaidPrice(0, 1250000)).toBe(1250000);
  });
  it('keeps credentials server-side and unwraps the Tapin envelope', async () => {
    process.env.TAPIN_WEBSERVICE_TOKEN = 'secret-token';
    process.env.TAPIN_SHOP_ID = 'shop-1';
    axiosRequestMock.mockResolvedValue(
      new Response(JSON.stringify({ returns: { status: 200 }, entries: { total_price: 42 } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await expect(tapinRequest('order/post/check-price', { city_code: 1 })).resolves.toEqual({
      total_price: 42,
    });
    const [url, init] = axiosRequestMock.mock.calls[0];
    expect(String(url)).toBe('https://api.tapin.ir/api/v2/public/order/post/check-price/');
    expect((init?.headers as Record<string, string>).Authorization).toBe('secret-token');
    expect(JSON.parse(String(init?.body))).toMatchObject({ shop_id: 'shop-1', city_code: 1 });
  });

  it('turns logical API failures into typed errors', async () => {
    process.env.TAPIN_WEBSERVICE_TOKEN = 'secret-token';
    process.env.TAPIN_SHOP_ID = 'shop-1';
    axiosRequestMock.mockResolvedValue(
      new Response(
        JSON.stringify({ returns: { status: 422, message: 'invalid shipment' }, entries: {} }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    await expect(tapinRequest('order/post/register', {})).rejects.toMatchObject({
      name: 'TapinError',
      status: 422,
      message: 'invalid shipment',
    } satisfies Partial<TapinError>);
  });

  it('maps out-of-range Tapin error codes to valid HTTP statuses', async () => {
    process.env.TAPIN_WEBSERVICE_TOKEN = 'secret-token';
    process.env.TAPIN_SHOP_ID = 'shop-1';
    axiosRequestMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          returns: { status: 1000, message: 'daily limit' },
          entries: {},
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    await expect(tapinRequest('order/post/register', {})).rejects.toMatchObject({
      status: 429,
      tapinCode: 1000,
    });
  });

  it('does not let an undefined shop override remove the configured shop id', async () => {
    process.env.TAPIN_WEBSERVICE_TOKEN = 'secret-token';
    process.env.TAPIN_SHOP_ID = 'shop-1';
    axiosRequestMock.mockResolvedValue(
      new Response(JSON.stringify({ returns: { status: 200 }, entries: {} }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await tapinRequest('order/post/detail', { order_id: 1, shop_id: undefined });
    expect(JSON.parse(String(axiosRequestMock.mock.calls[0][1]?.body))).toMatchObject({
      shop_id: 'shop-1',
      order_id: 1,
    });
  });

  it('preserves an explicitly selected shop and all customer filters', async () => {
    process.env.TAPIN_WEBSERVICE_TOKEN = 'secret-token';
    process.env.TAPIN_SHOP_ID = 'default-shop';
    axiosRequestMock.mockResolvedValue(
      new Response(
        JSON.stringify({ returns: { status: 200 }, entries: { list: [], total_count: 0 } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    await listTapinCustomers(2, 20, {
      shopId: 'selected-shop',
      phone: '02100000000',
      email: 'a@example.com',
      postalCode: '1234567890',
      state: 1,
      city: 2,
      createdAt: '1404-01-01',
    });
    expect(JSON.parse(String(axiosRequestMock.mock.calls[0][1]?.body))).toMatchObject({
      shop_id: 'selected-shop',
      phone: '02100000000',
      email: 'a@example.com',
      postal_code: '1234567890',
      state: 1,
      city: 2,
      created_at: '1404-01-01',
    });
  });

  it('retries transient failures only when the caller marks the request safe', async () => {
    process.env.TAPIN_WEBSERVICE_TOKEN = 'secret-token';
    process.env.TAPIN_SHOP_ID = 'shop-1';
    axiosRequestMock
      .mockResolvedValueOnce(
        new Response('busy', { status: 503, headers: { 'Retry-After': '0.001' } }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ returns: { status: 200 }, entries: { credit: 10 } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    await expect(tapinRequest('transaction/credit', {}, { retrySafe: true })).resolves.toEqual({
      credit: 10,
    });
    expect(axiosRequestMock).toHaveBeenCalledTimes(2);
  });

  it('retries safe requests after a temporary network failure', async () => {
    process.env.TAPIN_WEBSERVICE_TOKEN = 'secret-token';
    process.env.TAPIN_SHOP_ID = 'shop-1';
    axiosRequestMock
      .mockRejectedValueOnce(new TypeError('network unavailable'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ returns: { status: 200 }, entries: { credit: 12 } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    await expect(tapinRequest('transaction/credit', {}, { retrySafe: true })).resolves.toEqual({
      credit: 12,
    });
    expect(axiosRequestMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry unsafe writes after a transient failure', async () => {
    process.env.TAPIN_WEBSERVICE_TOKEN = 'secret-token';
    process.env.TAPIN_SHOP_ID = 'shop-1';
    axiosRequestMock.mockResolvedValueOnce(new Response('busy', { status: 503 }));

    await expect(tapinRequest('order/post/register', {})).rejects.toMatchObject({ status: 503 });
    expect(axiosRequestMock).toHaveBeenCalledTimes(1);
  });

  it('rejects missing Tapin credentials before making a network request', async () => {
    delete process.env.TAPIN_WEBSERVICE_TOKEN;
    delete process.env.TAPIN_SHOP_ID;

    await expect(tapinRequest('order/post/detail', {})).rejects.toThrow();
    expect(axiosRequestMock).not.toHaveBeenCalled();
  });

  it('applies bounded exponential backoff to unhealthy shipment syncs', () => {
    expect(tapinRetryDelayMs(1)).toBe(400);
    expect(tapinRetryDelayMs(9)).toBe(5_000);
    expect(tapinSyncBackoffMs(1)).toBe(5 * 60_000);
    expect(tapinSyncBackoffMs(20)).toBe(6 * 60 * 60_000);
    const now = Date.parse('2026-09-08T12:00:00.000Z');
    expect(
      isTapinSyncCandidateDue(
        { syncFailureCount: 3, syncLastErrorAt: new Date(now - 10 * 60_000) },
        now,
      ),
    ).toBe(false);
    expect(
      isTapinSyncCandidateDue(
        { syncFailureCount: 3, syncLastErrorAt: new Date(now - 21 * 60_000) },
        now,
      ),
    ).toBe(true);
  });

  it('rejects path traversal before contacting Tapin', async () => {
    process.env.TAPIN_WEBSERVICE_TOKEN = 'secret-token';
    process.env.TAPIN_SHOP_ID = 'shop-1';
    await expect(tapinRequest('../private', {})).rejects.toMatchObject({ status: 400 });
    expect(axiosRequestMock).not.toHaveBeenCalled();
  });

  it('requires corporate identifiers for a legal shop', () => {
    const result = tapinShopInputSchema.safeParse({ is_legal_shop: true });
    expect(result.success).toBe(false);
  });

  it('contains every shipment status documented by Tapin', () => {
    const documented = [
      -100, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 50, 70, 71, 72,
      74, 80, 81, 82, 83, 100, 101, 102, 103,
    ];
    expect(documented.every((status) => Boolean(TAPIN_STATUS_LABELS[status]))).toBe(true);
  });

  it('keeps returned status explicit instead of treating it as delivered', () => {
    expect(TAPIN_STATUS_LABELS[102]).toBe('عودت داده شده');
    expect(TAPIN_STATUS_LABELS[7]).toBe('توزیع شد');
    expect(TAPIN_STATUS_LABELS[102]).not.toBe(TAPIN_STATUS_LABELS[7]);
  });

  it('enforces Tapin locker retention rules', () => {
    const base = { invoiceId: 'x', provinceCode: 1, cityCode: 1, boxId: 1 };
    expect(tapinInvoiceRequestSchema.safeParse({ ...base, kioskId: 2, duration: 24 }).success).toBe(
      false,
    );
    expect(tapinInvoiceRequestSchema.safeParse({ ...base, kioskId: 2, duration: 48 }).success).toBe(
      true,
    );
    expect(tapinInvoiceRequestSchema.safeParse({ ...base, duration: 48 }).success).toBe(false);
  });

  it('protects and audits every Tapin mutation route', () => {
    const routes = [
      'src/app/api/admin/tapin/shipments/route.ts',
      'src/app/api/admin/tapin/shipments/[invoiceId]/route.ts',
      'src/app/api/admin/tapin/bulk-status/route.ts',
      'src/app/api/admin/tapin/credit-payment/route.ts',
      'src/app/api/admin/tapin/shops/route.ts',
      'src/app/api/admin/tapin/products/route.ts',
      'src/app/api/admin/tapin/products/[productId]/route.ts',
      'src/app/api/admin/tapin/products/catalog-sync/route.ts',
      'src/app/api/admin/tapin/sync/route.ts',
    ];
    for (const route of routes) {
      const source = readFileSync(resolve(process.cwd(), route), 'utf8');
      expect(source, route).toContain("requirePermission(request, 'orders:write')");
      expect(source, route).toContain('logAuditLater(');
    }
  });

  it('maps a local invoice to Tapin and converts toman prices to rial', () => {
    const payload = invoiceToTapin(
      {
        _id: 'invoice-id',
        number: 'INV-10',
        shippingPaymentMethod: 'online',
        addressSnapshot: {
          fname: 'علی',
          lname: 'رضایی',
          phone: '09121234567',
          postalCode: '1234567890',
          address: 'تهران، میدان آزادی',
        },
        lines: [{ title: 'کفش', qty: 2, unitPriceEffective: 125_000, weightGrams: 400 }],
      },
      {
        provinceCode: 1,
        cityCode: 1,
        boxId: 3,
        packetType: 2,
        packageWeight: 100,
        orderType: 1,
        registerType: 0,
        contentType: 1,
        hasInsurance: true,
      },
    );
    expect(payload.manual_id).toBe('INV-10');
    expect(payload.products[0]).toMatchObject({ count: 2, price: 1_250_000, weight: 400 });
  });

  it('fails before registration when catalog weights are missing', () => {
    expect(() =>
      invoiceToTapin(
        {
          _id: 'invoice-id',
          number: 'INV-11',
          addressSnapshot: {
            fname: 'علی',
            lname: 'رضایی',
            phone: '09121234567',
            postalCode: '1234567890',
            address: 'تهران',
          },
          lines: [{ title: 'کالا', qty: 1, unitPriceEffective: 10_000 }],
        },
        {
          provinceCode: 1,
          cityCode: 1,
          boxId: 3,
          packetType: 2,
          packageWeight: 100,
          orderType: 1,
          registerType: 0,
          contentType: 1,
          hasInsurance: true,
        },
      ),
    ).toThrow('وزن اقلام سفارش مشخص نیست');
  });

  it('normalizes Persian and Arabic digits in recipient contact data', () => {
    const payload = invoiceToTapin(
      {
        _id: 'invoice-id',
        number: 'INV-12',
        addressSnapshot: {
          fname: 'علی',
          lname: 'رضایی',
          phone: '۰۹۱۲۱۲۳۴۵۶۷',
          postalCode: '١٢٣٤٥٦٧٨٩٠',
          address: 'تهران',
        },
        lines: [{ title: 'کالا', qty: 1, unitPriceEffective: 10_000, weightGrams: 100 }],
      },
      {
        provinceCode: 1,
        cityCode: 1,
        boxId: 3,
        packetType: 2,
        packageWeight: 100,
        orderType: 1,
        registerType: 0,
        contentType: 1,
        hasInsurance: true,
      },
    );
    expect(payload.mobile).toBe('09121234567');
    expect(payload.postal_code).toBe('1234567890');
  });

  it('converts international Iranian mobile input to Tapin local format', () => {
    const payload = invoiceToTapin(
      {
        _id: 'invoice-id',
        number: 'INV-13',
        addressSnapshot: {
          fname: 'علی',
          lname: 'رضایی',
          phone: '+989121234567',
          postalCode: '1234567890',
          address: 'تهران',
        },
        lines: [{ title: 'کالا', qty: 1, unitPriceEffective: 10_000, weightGrams: 100 }],
      },
      {
        provinceCode: 1,
        cityCode: 1,
        boxId: 3,
        packetType: 2,
        packageWeight: 100,
        orderType: 1,
        registerType: 0,
        contentType: 1,
        hasInsurance: true,
      },
    );

    expect(payload.mobile).toBe('09121234567');
  });
});
