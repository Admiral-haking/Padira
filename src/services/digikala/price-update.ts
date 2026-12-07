import { DELETE, PATCH, POST } from '@/services/http/client';
import { dgkApiRoutes } from '@/digikala/constants/routes';
import { getDgkSelfTokenHeaders } from '@/digikala/utils/user-agent';
import { toTehranDateTime } from '@/lib/jalali';
import DgkVariantModel from '@/models/digikala/variants';
import { logErrorLater } from '@/observability/error-log';
import { isReferencePriceError, repairSellingPriceToReference } from './price-reference-repair';
import { dgkOpenApiRequest } from './open-api';
import { normalizeMarketplacePriceToman, tomanToRial } from '@/services/marketplace/validation';
import {
  executeMarketplaceMutation,
  pollMarketplaceReadback,
} from '@/services/marketplace/adapter-contract';
import { runDgkListingOperation } from './veriant-update';

/** Pull Digikala's own rejection reason out of the thrown HttpError's `.data`. */
function extractDgkErrorMessage(err: unknown): string {
  const data = (err as { data?: unknown })?.data;
  if (data && typeof data === 'object') {
    const rec = data as Record<string, unknown>;
    // Digikala validation errors usually nest field messages under `errors`.
    const errors = rec.errors;
    if (errors && typeof errors === 'object') {
      const first = Object.values(errors as Record<string, unknown>).flat()[0];
      if (typeof first === 'string' && first.trim()) return first;
    }
    if (typeof rec.message === 'string' && rec.message.trim()) return rec.message;
    if (typeof rec.error === 'string' && rec.error.trim()) return rec.error;
  }
  if (typeof data === 'string' && data.trim()) return data;
  return err instanceof Error ? err.message : 'dgk smart discount rejected';
}

export async function getDgkPriceUpdate(vendorId: string, barcode: string, seller_price: number) {
  const items = await DgkVariantModel.find({ vendorId, barcode });
  if (!items.length) {
    logErrorLater({
      category: 'sync',
      source: 'digikala.price-update.missing-barcode',
      error: new Error('dgk_variant_barcode_mapping_missing'),
      metadata: { vendorId, barcode, seller_price },
    });
    return;
  }
  if (items.length > 1) {
    const message = `dgk price update blocked: ambiguous barcode mapping for ${vendorId}/${barcode}`;
    logErrorLater({
      category: 'sync',
      source: 'digikala.price-update.ambiguous-barcode',
      error: new Error(message),
      metadata: {
        vendorId,
        barcode,
        seller_price,
        matches: items.map((item) => ({
          dgkVariantId: item.dgkVariantId,
          variantId: item.variantId ? String(item.variantId) : undefined,
        })),
      },
    });
    throw new Error(message);
  }

  return updateDgkPriceById(vendorId, items[0].dgkVariantId, seller_price);
}

export async function updateDgkPriceById(
  vendorId: string,
  dgkVariantId: number,
  seller_price: number,
) {
  const nextPrice = normalizeMarketplacePriceToman(seller_price);
  const auth = await getDgkSelfTokenHeaders(vendorId);
  const detail = await runDgkListingOperation(vendorId, dgkVariantId, () =>
    dgkOpenApiRequest<any>({
      vendorId,
      method: 'GET',
      path: ['variants', String(Math.floor(dgkVariantId))],
    }),
  );
  const detailVariant = detail?.data?.data ?? detail?.data ?? detail ?? {};
  const creditIncreasePercentage = Number(detailVariant?.credit_increase_percentage);
  if (!Number.isFinite(creditIncreasePercentage) || creditIncreasePercentage < 0) {
    throw new Error(`digikala_credit_increase_percentage_missing:${dgkVariantId}`);
  }
  const send = () =>
    PATCH<{ data: PatchResponse }>(
      dgkApiRoutes.variant_price_update,
      {
        variant_id: dgkVariantId,
        selling_price: nextPrice * 10,
        credit_increase_percentage: creditIncreasePercentage,
      },
      auth,
    );

  let rateLimit: Record<string, any> = {};
  let effectivePrice = nextPrice;
  try {
    const { response } = await runDgkListingOperation(vendorId, dgkVariantId, () =>
      executeMarketplaceMutation({
        execute: send,
        attempts: 3,
        baseDelayMs: 700,
      }),
    );
    rateLimit = (response as any)?.data?.rate_limit ?? {};
  } catch (error) {
    if (!isReferencePriceError(error)) throw error;

    // Digikala only accepts a selling price inside the reference-price window.
    // Fall back to the reference price so the listing stays sellable, and record
    // that the requested price was not applied.
    const repair = await runDgkListingOperation(vendorId, dgkVariantId, () =>
      repairSellingPriceToReference(vendorId, dgkVariantId),
    );
    if (!repair.repaired) throw error;

    logErrorLater({
      level: 'warning',
      category: 'sync',
      source: 'digikala.price-update.reference-price',
      message: `قیمت ارسالی (${nextPrice.toLocaleString('fa-IR')} تومان) خارج از بازه قیمت مرجع بود؛ قیمت به قیمت مرجع (${Math.round(
        repair.reference / 10,
      ).toLocaleString('fa-IR')} تومان) تغییر کرد`,
      statusCode: 400,
      metadata: {
        vendorId,
        dgkVariantId,
        requested: nextPrice,
        reference: repair.reference,
        previous: repair.previous,
      },
    });
    effectivePrice = Math.round(repair.reference / 10);
  }

  await DgkVariantModel.updateMany({ vendorId, dgkVariantId }, { $set: { price: effectivePrice } });

  const current = Number(rateLimit.current ?? 1);
  const max = Number(rateLimit.max ?? 1);
  const resetTime = rateLimit.resetTime;
  const rTime = new Date(resetTime?.date || Date.now() + 6e4).getTime();
  const diffMs = Number.isFinite(rTime) ? Math.max(0, rTime - Date.now()) : 0;
  const waitMs =
    max - current > 2
      ? Math.min(1200, Math.max(250, diffMs + 250))
      : Math.min(15000, diffMs + 1000);
  await new Promise((res) => setTimeout(res, waitMs));
  const readBack = await runDgkListingOperation(vendorId, dgkVariantId, () =>
    pollMarketplaceReadback({
      read: () =>
        dgkOpenApiRequest<any>({
          vendorId,
          method: 'GET',
          path: ['variants', String(Math.floor(dgkVariantId))],
        }),
      matches: (candidate) => {
        const variant = candidate?.data?.data ?? candidate?.data ?? candidate ?? {};
        const actualRial = Number(variant?.price_sale ?? variant?.selling_price ?? variant?.price);
        return Number.isFinite(actualRial) && Math.floor(actualRial / 10) === effectivePrice;
      },
      attempts: 6,
      delayMs: 1000,
    }),
  );
  const variant = readBack?.data?.data ?? readBack?.data ?? readBack ?? {};
  const actualRial = Number(variant?.price_sale ?? variant?.selling_price ?? variant?.price);
  const actualPrice = Number.isFinite(actualRial) ? Math.floor(actualRial / 10) : NaN;
  if (!Number.isFinite(actualPrice) || actualPrice !== effectivePrice) {
    throw new Error(
      `digikala_price_readback_mismatch:${vendorId}:${dgkVariantId}:${effectivePrice}:${Number.isFinite(actualPrice) ? actualPrice : 'missing'}`,
    );
  }
  return {
    ok: true,
    rate_limit: { current, max, resetTime },
    price: effectivePrice,
    observedPrice: actualPrice,
    readback: { verified: true, observedPrice: actualPrice },
  };
}

export async function deleteDgkSmartDiscount(vendorId: string, variantId: number) {
  const mutation = await runDgkListingOperation(vendorId, variantId, () =>
    executeMarketplaceMutation({
      execute: async () =>
        DELETE<Record<string, unknown>>(
          dgkApiRoutes.smart_discount_variants,
          await getDgkSelfTokenHeaders(vendorId),
          { variant_ids: [Math.floor(variantId)] },
        ),
      attempts: 3,
      baseDelayMs: 700,
    }),
  );
  return mutation.response;
}

type DgkSmartDiscountInput = {
  vendorId: string;
  variantId: number;
  /** Discounted selling price in تومان (converted to ریال for Digikala). */
  promotionPrice: number;
  /** Normalized ISO/datetime input; converted to Digikala's Tehran datetime format. */
  startedAt?: string;
  endAt?: string;
};

/**
 * Register a Smart Discount on a Digikala variant.
 *
 * Digikala's Smart Discount create endpoint expects snake_case fields under a
 * `variants` envelope. Prices are ریال; dates are Tehran wall-clock strings.
 */
export async function createDgkSmartDiscount({
  vendorId,
  variantId,
  promotionPrice,
  startedAt,
  endAt,
}: DgkSmartDiscountInput) {
  let nextPrice: number;
  if (!Number.isFinite(Number(promotionPrice)) || Number(promotionPrice) <= 0) {
    throw new Error('قیمت تخفیف دیجی‌کالا باید بزرگ‌تر از صفر باشد');
  }
  try {
    nextPrice = normalizeMarketplacePriceToman(promotionPrice);
  } catch {
    throw new Error('قیمت تخفیف دیجی‌کالا باید بزرگ‌تر از صفر و عدد صحیح باشد');
  }

  const startAtTehran = toTehranDateTime(startedAt);
  const endAtTehran = toTehranDateTime(endAt);
  const variant: Record<string, unknown> = {
    variantId,
    promotionPrice: tomanToRial(nextPrice),
    limit: 1,
    orderLimit: 1,
  };

  if (startAtTehran) variant.startedAt = startAtTehran;
  if (endAtTehran) variant.endAt = endAtTehran;

  const eligibleItems: any[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const eligibility = await runDgkListingOperation(vendorId, variantId, () =>
      dgkOpenApiRequest<any>({
        vendorId,
        method: 'GET',
        path: ['pricing', 'smart-discount', 'variants', 'eligible'],
        searchParams: new URLSearchParams([
          ['page', String(page)],
          ['size', '100'],
        ]),
      }),
    );
    const eligibilityRoot = eligibility?.data?.data ?? eligibility?.data ?? {};
    const pageItems = Array.isArray(eligibilityRoot)
      ? eligibilityRoot
      : Array.isArray(eligibilityRoot?.items)
        ? eligibilityRoot.items
        : [];
    eligibleItems.push(...pageItems);
    totalPages = Math.min(50, Number(eligibilityRoot?.pager?.total_pages ?? page));
    page += 1;
  } while (
    page <= totalPages &&
    !eligibleItems.some((item: any) =>
      [item?.variant_id, item?.product_variant_id, item?.variantId, item?.id].some(
        (id) => Number(id) === Math.floor(variantId),
      ),
    )
  );
  const isEligible = eligibleItems.some((item: any) =>
    [item?.variant_id, item?.product_variant_id, item?.variantId, item?.id].some(
      (id) => Number(id) === Math.floor(variantId),
    ),
  );
  if (!isEligible) {
    throw new Error(
      `دیجی‌کالا این واریانت را برای تخفیف هوشمند مجاز اعلام نکرده است: ${variantId}`,
    );
  }

  let response: {
    data?: Array<{ success?: boolean; message?: string | null; id?: number | string }> | unknown;
    message?: string;
  };
  try {
    const mutation = await runDgkListingOperation(vendorId, variantId, () =>
      executeMarketplaceMutation({
        execute: async () =>
          POST<typeof response>(
            dgkApiRoutes.smart_discount_variants,
            { data: [variant] },
            {
              ...(await getDgkSelfTokenHeaders(vendorId)),
            },
          ),
        attempts: 3,
        baseDelayMs: 700,
      }),
    );
    response = mutation.response;
  } catch (err) {
    // The HTTP layer throws a generic "Request Failed With Status N" and hides
    // Digikala's real reason in err.data — surface it so the operator can act on it.
    const message = extractDgkErrorMessage(err);
    logErrorLater({
      category: 'sync',
      source: 'digikala.smart-discount.create',
      error: err instanceof Error ? err : new Error(message),
      metadata: {
        vendorId,
        variantId,
        payload: { data: [variant] },
        upstreamStatus: (err as { status?: unknown })?.status,
        upstreamData: (err as { data?: unknown })?.data,
      },
    });
    throw new Error(message);
  }
  const responseData = (response as any)?.data;
  const objectRows =
    responseData && typeof responseData === 'object' && !Array.isArray(responseData)
      ? Object.values(responseData).filter(
          (item): item is Record<string, unknown> =>
            item !== null &&
            typeof item === 'object' &&
            ('success' in item || 'id' in item || 'message' in item),
        )
      : [];
  const rows: any[] = Array.isArray(responseData)
    ? responseData
    : Array.isArray(responseData?.data)
      ? responseData.data
      : objectRows.length
        ? objectRows
        : Array.isArray((response as any)?.result)
          ? (response as any).result
          : responseData &&
              typeof responseData === 'object' &&
              ('success' in responseData || 'id' in responseData)
            ? [responseData]
            : response &&
                typeof response === 'object' &&
                ('success' in (response as any) || 'id' in (response as any))
              ? [response]
              : [];
  const failed = rows.find(
    (item): item is { success?: boolean; message?: string | null } =>
      item !== null && typeof item === 'object' && item.success === false,
  );
  if (failed) {
    throw new Error(failed.message || response.message || 'dgk smart discount rejected');
  }
  // Digikala may acknowledge this asynchronous mutation with an empty body.
  // The active-discount read-back below is the source of truth; do not reject
  // a valid mutation only because the POST envelope had no rows.
  const readBack = await runDgkListingOperation(vendorId, variantId, () =>
    pollMarketplaceReadback({
      read: () =>
        dgkOpenApiRequest<any>({
          vendorId,
          method: 'GET',
          path: ['pricing', 'smart-discount', 'variants', 'active'],
          searchParams: new URLSearchParams([['search[query]', String(Math.floor(variantId))]]),
        }),
      matches: (candidate) => {
        const root = candidate?.data?.data ?? candidate?.data ?? candidate ?? {};
        const items = Array.isArray(root) ? root : Array.isArray(root?.items) ? root.items : [];
        const item = items.find((row: any) =>
          [row?.variant_id, row?.product_variant_id, row?.variantId].some(
            (id) => Number(id) === Math.floor(variantId),
          ),
        );
        const raw = item?.promotion_price ?? item?.promotionPrice;
        return Number.isFinite(Number(raw)) && Math.floor(Number(raw) / 10) === nextPrice;
      },
      attempts: 5,
      delayMs: 1000,
    }),
  );
  if (!readBack) {
    throw new Error(
      `digikala_smart_discount_readback_mismatch:${vendorId}:${variantId}:${nextPrice}`,
    );
  }
  return {
    ok: true,
    marketplace: 'dgk' as const,
    variantId,
    requestedPrice: nextPrice,
    observedPrice: nextPrice,
    response,
  };
}

interface PatchResponse {
  selling_price?: number;
  credit_increase_percentage?: number;
  rate_limit?: {
    max?: number;
    current?: number;
    resetTime?: {
      date?: string;
      timezone_type?: number;
      timezone?: string;
    };
  };
}
