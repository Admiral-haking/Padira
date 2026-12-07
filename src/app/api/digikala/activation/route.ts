import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { extractStatusCode, getErrorMessage, logErrorLater } from '@/observability/error-log';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { applyDgkActivation } from '@/services/digikala/activation';

export const runtime = 'nodejs';

/**
 * PATCH /api/digikala/activation — toggle one variant's activation on Digikala.
 *
 * Body: { vendorId, dgkVariantId, activation: boolean }
 * Proxies Digikala's `PUT variants/{variant_id}/activation`. Digikala's own HTTP
 * status (404 not-found, 403 scope, 429 rate-limit, 500 internal) is passed
 * through so the client can handle each case per the UX spec. Bulk activation is
 * driven client-side (concurrency-limited parallel PATCHes), so there is no
 * batch handler here.
 */
export async function PATCH(req: NextRequest): Promise<NextResponse> {
  await requirePermission(req, 'products:write');
  await connectMongoose();

  let payload: { vendorId?: string; dgkVariantId?: number; activation?: boolean | string };
  try {
    payload = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }

  const vendorId = typeof payload.vendorId === 'string' ? payload.vendorId.trim() : '';
  const dgkVariantId = Number(payload.dgkVariantId);
  const activation =
    payload.activation === true || payload.activation === 'true'
      ? true
      : payload.activation === false || payload.activation === 'false'
        ? false
        : undefined;

  if (!vendorId) return jsonError(400, 'vendorId is needed');
  if (activation === undefined) return jsonError(400, 'activation must be true or false');
  if (!Number.isFinite(dgkVariantId) || dgkVariantId <= 0) {
    return jsonError(400, 'dgkVariantId is needed');
  }

  try {
    // Activation and the advertised stock move together: activating pushes the
    // safe site stock first (Digikala refuses to activate an empty listing and an
    // active empty listing is an oversell), deactivating zeroes it afterwards.
    const outcome = await applyDgkActivation({
      vendorId,
      dgkVariantId,
      active: activation,
    });
    logAuditLater({
      action: 'update',
      entity: 'digikalaActivation',
      entityId: String(Math.floor(dgkVariantId)),
      entityLabel: String(Math.floor(dgkVariantId)),
      summary: activation ? 'فعال‌سازی تنوع در دیجی‌کالا' : 'غیرفعال‌سازی تنوع در دیجی‌کالا',
      actor: {
        id: req.headers.get('x-user-id') ?? undefined,
        phone: req.headers.get('x-user-phone') ?? undefined,
        roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
      },
      changes: [
        { field: 'activation', after: activation },
        ...(outcome.pushedStock !== undefined
          ? [{ field: 'seller_stock', after: outcome.pushedStock }]
          : []),
      ],
      severity: 'high',
      metadata: { vendorId, dgkVariantId: Math.floor(dgkVariantId), ...outcome },
      ...requestContext(req),
    });
    return NextResponse.json({ ok: true, ...outcome });
  } catch (err: any) {
    const rawStatus = extractStatusCode(err) ?? Number(err?.status);
    const status =
      Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus < 600 ? rawStatus : 400;
    // Digikala's own reason is far more useful than a generic sentence — the
    // previous mapping hid it, which is why a failing toggle looked like a
    // no-op. Keep a friendly hint only as a prefix.
    const upstream = getErrorMessage(err, '').trim();
    const sizeGuideRequired = /راهنمای سایز|سایز را تکمیل|size.?guide/i.test(
      `${upstream} ${JSON.stringify(err?.data ?? '')}`,
    );
    const variantPhotoRequired = /variant_photo|عکس و عکس اصلی تأییدشده|approved.*photo/i.test(
      `${upstream} ${JSON.stringify(err?.data ?? '')}`,
    );
    const hint = variantPhotoRequired
      ? 'فعال‌سازی انجام نشد: ابتدا عکس و عکس اصلی تأییدشده رنگ این تنوع را در دیجی‌کالا ثبت کنید.'
      : sizeGuideRequired
        ? 'فعال‌سازی انجام نشد: ابتدا راهنمای سایز این تنوع را در دیجی‌کالا تکمیل کنید.'
        : status === 404
          ? 'واریانت در دیجی‌کالا یافت نشد'
          : status === 403
            ? 'دسترسی کافی برای تغییر وضعیت وجود ندارد'
            : status === 429
              ? 'محدودیت نرخ دیجی‌کالا — کمی بعد دوباره تلاش کنید'
              : status >= 500
                ? 'خطای داخلی دیجی‌کالا — بعداً دوباره تلاش کنید'
                : '';
    const message =
      variantPhotoRequired || sizeGuideRequired
        ? hint
        : upstream && upstream !== `Request Failed With Status ${status}`
          ? upstream
          : hint || 'تغییر وضعیت واریانت ناموفق بود';
    logErrorLater({
      level: status >= 500 ? 'error' : 'warning',
      category: 'marketplace',
      source: 'digikala.activation.update',
      error: err,
      message,
      statusCode: status,
      route: req.nextUrl.pathname,
      method: req.method,
      metadata: {
        vendorId,
        dgkVariantId,
        activation,
        status,
        data: err?.data,
        errorCode: variantPhotoRequired
          ? 'VARIANT_APPROVED_PHOTO_REQUIRED'
          : sizeGuideRequired
            ? 'SIZE_GUIDE_REQUIRED'
            : undefined,
      },
    });
    return NextResponse.json(
      {
        error: message,
        status,
        ...(typeof err?.code === 'string' ? { code: err.code } : {}),
        ...(typeof err?.action === 'string' ? { action: err.action } : {}),
        ...(typeof err?.frozenReason === 'string' ? { frozenReason: err.frozenReason } : {}),
      },
      { status },
    );
  }
}
