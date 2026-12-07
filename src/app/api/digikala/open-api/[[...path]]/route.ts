import {
  dgkOpenApiRequest,
  getDgkFriendlyErrorMessage,
  getDgkErrorMessage,
  type DgkOpenApiMethod,
} from '@/services/digikala/open-api';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { logErrorLater } from '@/observability/error-log';
import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import {
  marketplaceStockPolicyMessage,
  resolveMarketplaceStockCeiling,
} from '@/services/inventory/marketplace-stock-policy';
import { withReferencePriceRepair } from '@/services/digikala/price-reference-repair';

export const runtime = 'nodejs';

type RouteContext = {
  params: Promise<{ path?: string[] }>;
};

const SUPPORTED_METHODS = new Set<DgkOpenApiMethod>(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

async function parseBody(req: NextRequest) {
  if (req.method === 'GET') return undefined;
  const contentType = req.headers.get('content-type') || '';

  if (contentType.includes('multipart/form-data')) {
    return {
      body: await req.formData(),
      bodyType: 'formData' as const,
    };
  }

  const text = await req.text();
  if (!text.trim()) return undefined;

  try {
    return {
      body: JSON.parse(text),
      bodyType: 'json' as const,
    };
  } catch {
    throw Object.assign(new Error('Invalid JSON body'), { status: 400 });
  }
}

type VariantWriteIntent = {
  variantId: number;
  stock?: number;
  activation?: boolean;
};

/**
 * Extracts every variant whose stock or activation this request can change and
 * validates each against the local marketplace stock ceiling. Returns `null`
 * when the request is allowed and `{ status, message }` when it must be rejected.
 */
async function enforceVariantWritePolicy(
  vendorId: string,
  method: DgkOpenApiMethod,
  path: string[],
  body: Record<string, unknown> | undefined,
): Promise<{
  status: number;
  message: string;
  code?: string;
  action?: string;
  frozenReason?: string;
} | null> {
  const p = path.map(String);
  const intents: VariantWriteIntent[] = [];

  // Single-variant endpoints.
  const variantId = Number(p[1]);
  const isVariantPut =
    method === 'PUT' && p[0] === 'variants' && Number.isInteger(variantId) && p.length === 2;
  const isStockPatch =
    method === 'PATCH' &&
    p[0] === 'variants' &&
    Number.isInteger(variantId) &&
    p[2] === 'seller-stock';
  const isActivationPut =
    method === 'PUT' && p[0] === 'variants' && Number.isInteger(variantId) && p[2] === 'activation';

  if (isVariantPut || isStockPatch || isActivationPut) {
    const stock = body?.seller_stock !== undefined ? Number(body.seller_stock) : undefined;
    const activation = body?.activation === true;
    if (isVariantPut && (stock !== undefined || activation)) {
      intents.push({ variantId, stock, activation });
    } else if (isStockPatch && stock !== undefined) {
      intents.push({ variantId, stock, activation });
    } else if (isActivationPut) {
      intents.push({ variantId, activation });
    }
  }

  // Batch endpoints.
  if (method === 'POST' && p[0] === 'batch' && p[1] === 'variant') {
    const items = Array.isArray(body?.items) ? body.items : [];
    for (const raw of items) {
      const item = (raw ?? {}) as Record<string, unknown>;
      const id = Number(item.variant_id);
      const payload = (item.payload ?? {}) as Record<string, unknown>;
      intents.push({
        variantId: id,
        stock: payload.seller_stock !== undefined ? Number(payload.seller_stock) : undefined,
        activation: payload.activation === true,
      });
    }
  }

  for (const intent of intents) {
    if (!Number.isInteger(intent.variantId)) continue; // upstream validates unknown ids
    const stock = intent.stock;
    if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) {
      return { status: 400, message: 'موجودی باید عدد صحیح و نامنفی باشد.' };
    }
    const needsCeiling = (stock !== undefined && stock > 0) || intent.activation === true;
    if (!needsCeiling) continue;

    const listing = await DgkVariantModel.findOne(
      { vendorId, dgkVariantId: intent.variantId },
      { variantId: 1, barcode: 1 },
    ).lean();
    if (!listing) {
      // Single-variant writes were rejected here before; keep that behaviour so
      // an unmapped id fails loudly. Batch items are left for Digikala to reject.
      if (intents.length === 1 && isSingleVariantWrite(method, p)) {
        return { status: 404, message: 'تنوع دیجی‌کالا پیدا نشد' };
      }
      continue;
    }

    let site;
    try {
      site = await resolveMarketplaceStockCeiling({
        variantId: listing.variantId,
        barcode: listing.barcode,
      });
    } catch (error) {
      return { status: 400, message: marketplaceStockPolicyMessage(error) };
    }
    if (stock !== undefined && stock > site.ceiling) {
      return { status: 400, message: `موجودی از سقف امن سایت (${site.ceiling}) بیشتر است.` };
    }
    if (intent.activation === true && site.ceiling <= 0) {
      return { status: 400, message: 'این تنوع موجودی امن برای فعال‌سازی ندارد.' };
    }
  }

  return null;
}

function isSingleVariantWrite(method: DgkOpenApiMethod, path: string[]) {
  const p = path.map(String);
  const id = Number(p[1]);
  return (
    method === 'PUT' &&
    p[0] === 'variants' &&
    Number.isInteger(id) &&
    (p.length === 2 || p[2] === 'activation')
  );
}

function normalizePackageDetailPayload(value: unknown, path: string[]) {
  if (path[0] !== 'packages' || path.length !== 2 || !value || typeof value !== 'object')
    return value;
  const envelope = value as Record<string, any>;
  const body = envelope.data && typeof envelope.data === 'object' ? envelope.data : envelope;
  const payload = body.data && typeof body.data === 'object' ? body.data : body;
  const items = payload.items;
  if (items && !Array.isArray(items) && Array.isArray(items.package_products)) {
    payload.items = items.package_products;
  }
  return value;
}

async function handle(req: NextRequest, context: RouteContext) {
  const method = req.method as DgkOpenApiMethod;
  if (!SUPPORTED_METHODS.has(method)) return jsonError(405, 'Method not allowed');

  // Reads (orders/questions/finance/promotions/insight …) only need read access;
  // anything that mutates Digikala state needs product write.
  const readOnly = method === 'GET';
  await requirePermission(req, readOnly ? 'products:read' : 'products:write');
  await connectMongoose();

  const { path = [] } = await context.params;
  const searchParams = req.nextUrl.searchParams;
  const vendorId = (searchParams.get('vendorId') ?? '').trim();
  const raw = searchParams.get('raw') === '1';

  if (!vendorId) return jsonError(400, 'vendorId is needed');

  try {
    const parsedBody = await parseBody(req);
    const body = (parsedBody?.body ?? undefined) as Record<string, unknown> | undefined;

    // Enforce the marketplace stock/activation policy before any write that can
    // move stock or flip activation. The guard is keyed on the *body fields*
    // (not just the path) so `PUT variants/{id}`, the batch endpoints and the
    // per-variant endpoints are all covered; a caller cannot dodge the ceiling
    // by choosing a different route shape.
    const policy = await enforceVariantWritePolicy(vendorId, method, path, body);
    if (policy !== null) {
      return NextResponse.json(
        {
          error: policy.message,
          ...(policy.code ? { code: policy.code } : {}),
          ...(policy.action ? { action: policy.action } : {}),
          ...(policy.frozenReason ? { frozenReason: policy.frozenReason } : {}),
        },
        { status: policy.status },
      );
    }

    const send = () =>
      dgkOpenApiRequest({
        vendorId,
        method,
        path,
        searchParams,
        body: parsedBody?.body,
        bodyType: parsedBody?.bodyType,
        raw,
      });

    // Digikala validates the whole variant on a stock/activation write, so a
    // variant whose selling price drifted outside the reference-price window is
    // rejected with «قیمت فروش باید در بازه قیمت مرجع باشد». Reset the price to
    // the reference price and retry once instead of failing the operator.
    const variantWriteId = Number(path[1]);
    const result =
      isSingleVariantWrite(method, path) && Number.isInteger(variantWriteId)
        ? await withReferencePriceRepair(vendorId, variantWriteId, send)
        : await send();

    if (raw && result.response) {
      return new NextResponse(result.response.body, {
        status: result.status,
        headers: {
          'content-type': result.contentType || 'application/octet-stream',
          'content-disposition': result.response.headers.get('content-disposition') || 'attachment',
        },
      });
    }

    return NextResponse.json({
      status: result.status,
      contentType: result.contentType,
      data: normalizePackageDetailPayload(result.data, path),
    });
  } catch (error: any) {
    if (error?.status === 400 && error?.message === 'Invalid JSON body') {
      return jsonError(400, error.message);
    }

    // Extract the human-readable message from DGK's error body so the UI
    // can surface the real reason instead of a generic English string.
    const dgkData = error?.data as Record<string, unknown> | string | undefined;
    const friendlyMessage = getDgkFriendlyErrorMessage(error?.status, dgkData);
    const dgkMessage = friendlyMessage === 'خطای نامشخص دیجی‌کالا' ? undefined : friendlyMessage;

    const status = error?.status ?? 500;
    const friendly =
      dgkMessage ||
      (status === 401
        ? 'احراز هویت دیجی‌کالا منقضی شده — دوباره متصل شوید'
        : status === 422
          ? `اطلاعات ارسالی معتبر نیست${dgkMessage ? `: ${dgkMessage}` : ''}`
          : status === 429
            ? 'محدودیت تعداد درخواست دیجی‌کالا — کمی بعد تلاش کنید'
            : status === 504
              ? 'پاسخ دیجی‌کالا بیش از حد طول کشید؛ وضعیت عملیات نامشخص است، کمی بعد دوباره بررسی کنید'
              : `درخواست دیجی‌کالا ناموفق بود (خطای ${status})`);

    logErrorLater({
      category: 'api',
      source: 'digikala.open-api.proxy',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
      metadata: {
        vendorId,
        path: path.join('/'),
        status,
        data: error?.data,
        message: dgkMessage,
      },
    });

    const response = NextResponse.json(
      {
        error: friendly,
        status,
        data: error?.data,
      },
      { status },
    );
    if (status === 429 || status === 502 || status === 503 || status === 504) {
      response.headers.set('Retry-After', status === 429 ? '10' : '3');
    }
    return response;
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
