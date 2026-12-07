import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';

import ProductModel from '@/business/model-access/catalog/Product';
import { connectMongoose } from '@/lib/mongoose';
import { InvoiceModel } from '@/business/model-access/orders/Invoice';
import { getSiteConfig } from '@/services/settings/settingsService';
import { getErrorMessage, logErrorLater } from '@/observability/error-log';
import { validateTorobJwt } from '@/services/torob/auth';
import { TOROB_JSON_HEADERS } from '@/services/torob/constants';
import { getTorobProductPageUrl } from '@/services/torob/product-feed';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TOROB_DB_TIMEOUT_MS = 8_000;

class TorobOrderTimeoutError extends Error {
  constructor(operation: string) {
    super(`${operation}_timeout`);
    this.name = 'TorobOrderTimeoutError';
  }
}

function jsonResponse(body: unknown, init?: ResponseInit): NextResponse {
  return NextResponse.json(body, {
    ...init,
    headers: {
      ...TOROB_JSON_HEADERS,
      ...(init?.headers ?? {}),
    },
  });
}

function isConnectivityProbe(req: NextRequest): boolean {
  return (
    !req.headers.get('X-Torob-Token') &&
    !req.nextUrl.searchParams.get('purchase_timestamp_gt') &&
    !req.nextUrl.searchParams.get('limit')
  );
}

async function withTorobTimeout<T>(operation: Promise<T>, label: string): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new TorobOrderTimeoutError(label)), TOROB_DB_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function isoMicro(date: Date): string {
  return date.toISOString().replace(/\.(\d{3})Z$/, '.$1000Z');
}

function parseLimit(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1000) return null;
  return Math.floor(parsed);
}

function parseUtcDate(value: string | null): Date | null {
  if (!value || !value.includes('T') || !value.endsWith('Z')) return null;
  const normalized = value.replace(/\.(\d{3})\d{1,3}Z$/, '.$1Z');
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

async function isTorobOrderTrackingEnabled(): Promise<boolean> {
  if (process.env.TOROB_ORDER_TRACKING_ENABLED === 'true') return true;
  if (process.env.TOROB_ORDER_TRACKING_ENABLED === 'false') return false;

  const config = await getSiteConfig();
  const values = (config?.values ?? {}) as Record<string, unknown>;
  return values.torobOrderTrackingEnabled === true || values.torobOrderTrackingEnabled === 'true';
}

function resolvePsp(paymentMethod?: string | null): string | undefined {
  const normalized = paymentMethod?.trim().toLowerCase();
  if (!normalized) return undefined;
  if (normalized === 'torob' || normalized === 'torobpay') return 'torobpay';
  return normalized;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  if (isConnectivityProbe(req)) {
    return jsonResponse({ success: true, data: [] });
  }

  try {
    await validateTorobJwt(req);
  } catch (error) {
    return jsonResponse(
      { success: false, error: error instanceof Error ? error.message : 'invalid_token' },
      { status: 401 },
    );
  }

  try {
    await withTorobTimeout(connectMongoose(), 'mongo_connect');

    if (!(await withTorobTimeout(isTorobOrderTrackingEnabled(), 'site_config'))) {
      return jsonResponse(
        { success: false, error: 'torob_order_tracking_disabled' },
        { status: 403 },
      );
    }

    const purchaseTimestampGt = parseUtcDate(req.nextUrl.searchParams.get('purchase_timestamp_gt'));
    if (!purchaseTimestampGt) {
      return jsonResponse(
        { success: false, error: 'purchase_timestamp_gt must be a valid ISO 8601 UTC timestamp' },
        { status: 400 },
      );
    }

    const limit = parseLimit(req.nextUrl.searchParams.get('limit'));
    if (!limit) {
      return jsonResponse(
        { success: false, error: 'limit is required and must be between 1 and 1000' },
        { status: 400 },
      );
    }

    const invoices = await withTorobTimeout(
      InvoiceModel.find({
        torobClid: { $exists: true, $ne: '' },
        status: { $in: ['paid', 'canceled', 'refunded'] },
        // Torob validates every returned purchase_timestamp against the requested
        // purchase_timestamp_gt cursor. Updated older invoices belong in the
        // action/status stream, not this purchase-time order feed.
        createdAt: { $gt: purchaseTimestampGt },
      })
        .sort({ createdAt: 1 })
        .limit(limit)
        .lean()
        .exec(),
      'invoice_query',
    );

    if (!invoices.length) {
      return jsonResponse({ success: true, data: [] });
    }

    const productIds = Array.from(
      new Set(
        invoices
          .flatMap((invoice) => invoice.lines ?? [])
          .map((line) => line.productId?.toString?.() ?? '')
          .filter((id) => Types.ObjectId.isValid(id)),
      ),
    );

    const products = productIds.length
      ? await withTorobTimeout(
          ProductModel.find(
            { _id: { $in: productIds.map((id) => new Types.ObjectId(id)) } },
            { slug: 1 },
          )
            .lean()
            .exec(),
          'product_query',
        )
      : [];

    const slugByProductId = new Map(
      products.map((product) => [product._id.toString(), String(product.slug ?? '')]),
    );
    const baseUrl = new URL((process.env.APP_BASE_URL || 'http://62.3.41.87').replace(/\/+$/, ''));

    const data = invoices.map((invoice) => {
      const productsPayload = (invoice.lines ?? []).map((line) => {
        const productId = line.productId?.toString?.() ?? '';
        const slug = slugByProductId.get(productId) || line.productSlug || '';
        const quantity = Math.max(1, Math.floor(line.qty ?? line.requestedQty ?? 1));
        return {
          product_url: slug ? getTorobProductPageUrl(slug, baseUrl) : `${baseUrl.toString()}/store`,
          product_price: Math.max(
            0,
            Math.floor(line.unitPriceEffective ?? line.unitPriceBase ?? 0),
          ),
          quantity,
        };
      });

      const status =
        invoice.status === 'canceled' || invoice.status === 'refunded' ? 'cancelled' : 'completed';
      const psp = resolvePsp(invoice.paymentMethod);
      const invoiceExtras = invoice as unknown as { torobClid?: unknown };
      const payload: Record<string, unknown> = {
        purchase_timestamp: isoMicro(new Date(invoice.createdAt ?? Date.now())),
        last_updated_timestamp: isoMicro(
          new Date(invoice.updatedAt ?? invoice.createdAt ?? Date.now()),
        ),
        torob_clid:
          typeof invoiceExtras.torobClid === 'string' ? invoiceExtras.torobClid : undefined,
        status,
        order_value: Math.max(
          0,
          Math.floor((invoice.subtotal ?? 0) - (invoice.discountTotal ?? 0)),
        ),
        shipping_amount: Math.max(
          0,
          Math.floor(invoice.shippingTotal ?? invoice.shippingPrice ?? 0),
        ),
        phone_number: invoice.addressSnapshot?.phone,
        products: productsPayload,
      };

      if (psp) payload.psp = psp;
      Object.keys(payload).forEach((key) => {
        if (payload[key] === undefined || payload[key] === null) delete payload[key];
      });
      return payload;
    });

    return jsonResponse({ success: true, data });
  } catch (error) {
    const message = getErrorMessage(error, 'torob_order_tracking_unavailable');
    console.error('[torob-orders] failed to serve order tracking API', error);
    logErrorLater({
      level: error instanceof TorobOrderTimeoutError ? 'warning' : 'error',
      category: 'marketplace',
      source: 'torob.order_tracking',
      message,
      error,
      statusCode: 503,
      route: req.nextUrl.pathname,
      method: req.method,
      metadata: {
        host: req.headers.get('host'),
        forwardedHost: req.headers.get('x-forwarded-host'),
        userAgent: req.headers.get('user-agent'),
        purchaseTimestampGt: req.nextUrl.searchParams.get('purchase_timestamp_gt'),
        limit: req.nextUrl.searchParams.get('limit'),
      },
    });

    return jsonResponse(
      { success: false, error: 'torob_order_tracking_unavailable' },
      { status: 503 },
    );
  }
}

export async function HEAD(): Promise<NextResponse> {
  return new NextResponse(null, { status: 200, headers: TOROB_JSON_HEADERS });
}

export async function OPTIONS(): Promise<NextResponse> {
  return new NextResponse(null, { status: 204, headers: TOROB_JSON_HEADERS });
}
