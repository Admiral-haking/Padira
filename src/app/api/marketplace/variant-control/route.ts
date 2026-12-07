import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { connectMongoose } from '@/lib/mongoose';
import { requirePermission, HttpError } from '@/lib/auth';
import { jsonError } from '@/lib/http';

import { createDgkSmartDiscount, updateDgkPriceById } from '@/services/digikala/price-update';
import {
  updateDgkVariantStockById,
  updateDgkActivationById,
} from '@/services/digikala/veriant-update';
import {
  bslVariantPriceUpdate,
  bslVariantUpdate,
  bslVariantDiscountUpdate,
} from '@/services/basalaam/updateVarinat';
import { snpSyncPrice, snpSyncStock, snpSyncSpecialPrice } from '@/services/snapp/sync-stock';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import BslVariantModel from '@/business/model-access/basalaam/variants';
import SnapVariantModel from '@/business/model-access/snapp/variants';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';
import { extractStatusCode, getErrorMessage } from '@/observability/error-log';
import { assertHolooStockLimit } from '@/services/holoo/stock-limit';
import { normalizeDateInput } from '@/lib/jalali';
import {
  marketplaceStockPolicyMessage,
  resolveMarketplaceStockCeiling,
} from '@/services/inventory/marketplace-stock-policy';

/**
 * Re-read the marketplace record's persisted price/stock after a push. The
 * per-service helpers only write the local cache on a SUCCESSFUL marketplace
 * call (and swallow failures), so this reflects what actually landed — letting
 * the UI show the real value instead of optimistically echoing the input
 * (which made a rejected stock of 0 look applied when it wasn't).
 */
async function readCurrent(service: 'dgk' | 'snp' | 'bsl', vendorId: string, barcode: string) {
  const query = { vendorId, barcode };
  const projection = { price: 1, quantity: 1 } as const;
  const rec =
    service === 'dgk'
      ? await DgkVariantModel.findOne(query, projection).lean()
      : service === 'bsl'
        ? await BslVariantModel.findOne(query, projection).lean()
        : await SnapVariantModel.findOne(query, projection).lean();
  if (!rec) return null;
  return { price: Number(rec.price ?? 0), quantity: Number(rec.quantity ?? 0) };
}

async function resolveDgkVariantId(vendorId: string, barcode: string, input?: number) {
  if (input && Number.isFinite(input)) return Math.floor(input);
  const rows = await DgkVariantModel.find(
    { vendorId, barcode },
    { dgkVariantId: 1, variantId: 1, barcode: 1 },
  ).lean();
  if (!rows.length) throw new Error('تنوع دیجی‌کالا برای این barcode پیدا نشد');
  if (rows.length > 1) {
    throw new Error(
      `تنوع دیجی‌کالا برای ${vendorId}/${barcode} مبهم است و باید با dgkVariantId مشخص شود`,
    );
  }
  return Number(rows[0].dgkVariantId);
}

function parsePositiveNumber(value: number | undefined): number | undefined {
  if (value === undefined) return undefined;
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : undefined;
}

function marketplaceResponseStatus(error: unknown): number {
  const status = extractStatusCode(error);
  if (status && status >= 400 && status < 600) return status;
  return 400;
}

function marketplaceResponseCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const record = error as Record<string, unknown>;
  const data = record.data;
  if (data && typeof data === 'object') {
    const code = (data as Record<string, unknown>).code;
    if (typeof code === 'string' && code.trim()) return code.trim().slice(0, 120);
  }
  const code = record.code;
  return typeof code === 'string' && code.trim() ? code.trim().slice(0, 120) : undefined;
}

export const runtime = 'nodejs';

/**
 * PATCH /api/marketplace/variant-control — update a single linked variant on ONE
 * marketplace (independently of the others), by barcode/sku.
 *
 * Body: { service: "dgk"|"snp"|"bsl", vendorId, barcode, price?, stock?, active? }
 *   price  — تومان (each marketplace helper converts to its own unit)
 *   stock  — موجودی
 *   active — Digikala has an explicit toggle; Snapp/Basalam use stock 0 or the
 *            reservation-aware safe ceiling because their adapters expose
 *            sellability through stock.
 *
 * Reuses the same proven per-service helpers the bulk sync uses, so units and
 * auth are handled exactly the same way.
 */
const bodySchema = z
  .object({
    service: z.enum(['dgk', 'snp', 'bsl']),
    vendorId: z.string().trim().min(1),
    barcode: z.string().trim().min(1),
    price: z.number().nonnegative().optional(),
    basePrice: z.number().nonnegative().optional(),
    stock: z.number().int().nonnegative().optional(),
    active: z.boolean().optional(),
    // Phase 2 — discount (تخفیف). Snapp also accepts a time window.
    discountPrice: z.number().nonnegative().optional(),
    discountPercent: z.number().positive().max(99).optional(),
    discountStart: z.string().trim().optional(),
    discountEnd: z.string().trim().optional(),
    dgkVariantId: z.number().int().positive().optional(),
  })
  .refine(
    (value) => !(value.discountPrice !== undefined && value.discountPercent !== undefined),
    'قیمت تخفیف و درصد تخفیف را هم‌زمان ارسال نکنید',
  );

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  try {
    await requirePermission(req, 'products:write');
  } catch (err) {
    if (err instanceof HttpError) return jsonError(err.status, err.message);
    throw err;
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success)
    return jsonError(400, parsed.error.issues[0]?.message || 'درخواست نامعتبر است');

  const {
    service,
    vendorId,
    barcode,
    price,
    basePrice: rawBasePrice,
    stock,
    active,
    discountPrice,
    discountPercent,
    discountStart,
    discountEnd,
    dgkVariantId,
  } = parsed.data;
  if (
    price === undefined &&
    stock === undefined &&
    active === undefined &&
    discountPrice === undefined &&
    discountPercent === undefined
  ) {
    return jsonError(400, 'حداقل یکی از قیمت / موجودی / وضعیت / تخفیف لازم است');
  }

  const basePrice = parsePositiveNumber(rawBasePrice ?? price);
  const explicitDiscountPrice = parsePositiveNumber(discountPrice);
  const calculatedDiscountPrice =
    explicitDiscountPrice ??
    (discountPercent !== undefined
      ? Math.floor(((basePrice ?? 0) * (100 - discountPercent)) / 100)
      : undefined);
  const finalDiscountPrice = calculatedDiscountPrice;
  const normalizedStart = normalizeDateInput(discountStart);
  const normalizedEnd = normalizeDateInput(discountEnd);

  if (discountPercent !== undefined && basePrice === undefined) {
    return jsonError(400, 'برای تخفیف درصدی، قیمت اصلی لازم است');
  }
  if (finalDiscountPrice !== undefined && finalDiscountPrice <= 0) {
    return jsonError(400, 'قیمت با تخفیف باید بزرگ‌تر از صفر باشد');
  }
  if (discountStart && !normalizedStart) return jsonError(400, 'تاریخ شروع تخفیف معتبر نیست');
  if (discountEnd && !normalizedEnd) return jsonError(400, 'تاریخ پایان تخفیف معتبر نیست');
  if (
    finalDiscountPrice !== undefined &&
    service === 'dgk' &&
    (!normalizedStart || !normalizedEnd)
  ) {
    return jsonError(400, 'دیجی‌کالا برای تخفیف هوشمند تاریخ شروع و پایان را الزامی می‌داند');
  }
  if (normalizedStart && normalizedEnd && normalizedStart >= normalizedEnd) {
    return jsonError(400, 'تاریخ شروع تخفیف باید قبل از پایان باشد');
  }
  if (
    finalDiscountPrice !== undefined &&
    basePrice !== undefined &&
    finalDiscountPrice >= basePrice
  ) {
    return jsonError(400, 'قیمت با تخفیف باید کمتر از قیمت اصلی باشد');
  }

  await connectMongoose();
  let safeCeiling: number | undefined;
  if ((stock !== undefined && stock > 0) || active === true) {
    try {
      const site = await resolveMarketplaceStockCeiling({ barcode });
      if (stock !== undefined && stock > site.ceiling) {
        return jsonError(
          400,
          `موجودی درخواستی از سقف امن سایت (${site.ceiling.toLocaleString('fa-IR')}) بیشتر است.`,
        );
      }
      if (active === true && site.ceiling <= 0) {
        return jsonError(400, 'این تنوع موجودی امن برای فعال‌سازی در مارکت‌پلیس ندارد.');
      }
      safeCeiling = Math.max(0, site.ceiling);
    } catch (error) {
      return jsonError(400, marketplaceStockPolicyMessage(error));
    }
  }
  const stockForHolooLimit =
    stock ?? (service !== 'dgk' && active !== undefined ? (active ? safeCeiling : 0) : undefined);
  if (stockForHolooLimit !== undefined) {
    await assertHolooStockLimit(barcode, stockForHolooLimit);
  }
  const applied: string[] = [];
  const confirmations: unknown[] = [];
  // Basalam and Snapp do not expose the Digikala-style activation endpoint in
  // this panel. Their sellable state is represented by stock: zero hides a
  // listing and a positive, reservation-aware site ceiling makes it sellable.
  // Previously `active` was silently ignored for both services, so the API
  // returned success without sending any request at all.
  const nonDgkStock =
    service === 'dgk'
      ? undefined
      : (stock ?? (active === undefined ? undefined : active ? safeCeiling : 0));
  try {
    if (service === 'dgk') {
      const resolvedDgkVariantId = await resolveDgkVariantId(vendorId, barcode, dgkVariantId);
      if (price !== undefined && finalDiscountPrice === undefined) {
        await updateDgkPriceById(vendorId, resolvedDgkVariantId, price);
        applied.push('price');
      }
      if (stock !== undefined) {
        if (stock === 0) {
          // Digikala rejects seller_stock=0 for an active listing. Deactivation
          // is the marketplace's supported zero-sellable state; sending the
          // rejected stock request first only created a noisy 400 and left the
          // operator believing that the zero had not been applied.
          await updateDgkActivationById(vendorId, resolvedDgkVariantId, false);
          await DgkVariantModel.updateMany(
            { vendorId, dgkVariantId: resolvedDgkVariantId },
            {
              $set: {
                quantity: 0,
                lastIntendedSellerStock: 0,
                lastStockPushedAt: new Date(),
              },
            },
          );
        } else {
          await updateDgkVariantStockById(vendorId, resolvedDgkVariantId, stock);
        }
        applied.push('stock');
      }
      if (active !== undefined) {
        // Activation and the advertised stock travel together: Digikala refuses
        // to activate a listing it considers empty, and leaving the old stock on
        // a deactivated listing keeps it sellable elsewhere.
        if (active && stock === undefined && safeCeiling !== undefined) {
          // `active:false` on DgkVariantModel is a marketplace snapshot. It can
          // be stale while the seller listing is already active again. An
          // explicit admin activation is the one operation allowed to repair
          // that snapshot, so do not let the regular-stock guard reject the
          // activation before the provider is contacted.
          await updateDgkVariantStockById(vendorId, resolvedDgkVariantId, safeCeiling, {
            allowInactive: true,
          });
          applied.push('stock');
        }
        await updateDgkActivationById(vendorId, resolvedDgkVariantId, active);
        applied.push('active');
        if (!active && stock === undefined) {
          await DgkVariantModel.updateMany(
            { vendorId, dgkVariantId: resolvedDgkVariantId },
            {
              $set: {
                active: false,
                quantity: 0,
                lastIntendedSellerStock: 0,
                lastStockPushedAt: new Date(),
              },
            },
          );
          applied.push('stock');
        }
      }
      // Smart Discount requires the exact Digikala variant id. Never fall back to
      // a permanent selling-price update: that is not a discount operation.
      if (finalDiscountPrice !== undefined) {
        if (resolvedDgkVariantId) {
          const confirmation = await createDgkSmartDiscount({
            vendorId,
            variantId: resolvedDgkVariantId,
            promotionPrice: finalDiscountPrice,
            startedAt: normalizedStart,
            endAt: normalizedEnd,
          });
          await DgkVariantModel.updateMany(
            { vendorId, dgkVariantId: resolvedDgkVariantId },
            { $set: { promotionPrice: confirmation.observedPrice } },
          );
          confirmations.push(confirmation);
        } else {
          return jsonError(
            400,
            'تخفیف دیجی‌کالا اعمال نشد: شناسه واریانت دیجی‌کالا یافت نشد. ابتدا محصول را در دیجی‌کالا همگام‌سازی کنید.',
          );
        }
        applied.push('discount');
      }
    } else if (service === 'bsl') {
      if (price !== undefined && finalDiscountPrice === undefined) {
        await bslVariantPriceUpdate(vendorId, barcode, price);
        applied.push('price');
      }
      if (nonDgkStock !== undefined) {
        await bslVariantUpdate(vendorId, barcode, nonDgkStock);
        applied.push('stock');
      }
      if (finalDiscountPrice !== undefined) {
        confirmations.push(await bslVariantDiscountUpdate(vendorId, barcode, finalDiscountPrice));
        applied.push('discount');
      }
      // Basalam has no simple active toggle here; stock 0 hides the variant.
    } else {
      // snapp — vendor-level helpers resolve the branch internally.
      if (price !== undefined && finalDiscountPrice === undefined) {
        await snpSyncPrice(vendorId, [{ sku: barcode, price }]);
        applied.push('price');
      }
      if (nonDgkStock !== undefined) {
        await snpSyncStock(vendorId, [{ sku: barcode, stock: nonDgkStock }]);
        applied.push('stock');
      }
      if (finalDiscountPrice !== undefined) {
        confirmations.push(
          await snpSyncSpecialPrice(vendorId, [
            {
              sku: barcode,
              special_price: finalDiscountPrice,
              special_price_start_at: normalizedStart,
              special_price_end_at: normalizedEnd,
            },
          ]),
        );
        applied.push('discount');
      }
    }
    const current = await readCurrent(service, vendorId, barcode);
    logAuditLater({
      action: 'update',
      entity: 'marketplaceVariant',
      entityId: barcode,
      entityLabel: `${service}:${barcode}`,
      summary: 'ویرایش تنوع در مارکت‌پلیس',
      actor: actorFromRequestHeaders(req),
      severity: 'high',
      changes: [
        ...(price !== undefined ? [{ field: 'price', after: price }] : []),
        ...(stock !== undefined ? [{ field: 'stock', after: stock }] : []),
        ...(active !== undefined ? [{ field: 'active', after: active }] : []),
        ...(finalDiscountPrice !== undefined
          ? [{ field: 'discountPrice', after: finalDiscountPrice }]
          : []),
        ...(discountPercent !== undefined
          ? [{ field: 'discountPercent', after: discountPercent }]
          : []),
      ],
      metadata: { service, vendorId, barcode, dgkVariantId, applied, current },
      ...requestContext(req),
    });
    // A direct marketplace edit is intentionally independent from the site
    // ledger. Scheduled discrepancy scans only observe the difference; they do
    // not silently overwrite this provider-side value. An explicit site-side
    // edit or a reviewed manual resend is the only way to push another value.
    return NextResponse.json({
      ok: true,
      service,
      applied,
      confirmations,
      current,
      ...(stock !== undefined
        ? {
            marketplaceDifferenceNotice:
              'موجودی مقصد مستقل ثبت شد؛ اختلاف آن با موجودی سایت فقط نمایش و گزارش می‌شود و سیستم خودکار بازنویسی نمی‌کند.',
          }
        : {}),
    });
  } catch (err) {
    const status = marketplaceResponseStatus(err);
    const message = getErrorMessage(
      err,
      err instanceof Error ? err.message : 'خطا در به‌روزرسانی مارکت‌پلیس',
    );
    return NextResponse.json(
      {
        error: message,
        status,
        ...(marketplaceResponseCode(err) ? { code: marketplaceResponseCode(err) } : {}),
      },
      { status },
    );
  }
}
