import { PUT } from '@/services/http/client';
import { withReferencePriceRepair } from './price-reference-repair';
import { dgkApiRoutes } from '@/digikala/constants/routes';
import { forceDgkRefreshToken } from '@/digikala/utils/token';
import { getDgkSelfTokenHeaders } from '@/digikala/utils/user-agent';
import DgkVariantModel from '@/models/digikala/variants';
import { logErrorLater } from '@/observability/error-log';
import { dgkOpenApiRequest } from './open-api';
import { normalizeMarketplaceStock } from '@/services/marketplace/validation';
import {
  executeMarketplaceMutation,
  pollMarketplaceReadback,
  withMarketplaceRetry,
} from '@/services/marketplace/adapter-contract';
import {
  asDgkSalesLockedOrInactiveError,
  DGK_SALES_LOCKED_OR_INACTIVE_CODE,
  DGK_SALES_LOCKED_OR_INACTIVE_MESSAGE,
  isDgkSalesLockedOrInactiveError,
} from './listing-state';

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

function dgkErrorText(error: any): string {
  try {
    return JSON.stringify(error?.data ?? error?.message ?? error).toLowerCase();
  } catch {
    return String(error?.message ?? error).toLowerCase();
  }
}

export function isDgkApprovedImageRequiredError(error: unknown): boolean {
  const text = dgkErrorText(error);
  return /approved.*(image|photo)|main.*(image|photo)|عکس.*(اصلی|تأیید|تایید)|رنگ.*عکس/.test(text);
}

async function withDgkTransientRetry<T>(operation: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await operation();
    } catch (error: any) {
      lastError = error;
      const status = Number(error?.status);
      if (status < 500 || status >= 600 || attempt === 3) throw error;
      await sleep(1500 * 2 ** (attempt - 1));
    }
  }
  throw lastError;
}

/** Wait suggested by a 429 body (rate_limit.resetTime), capped to 30s. */
function retryAfterMs(err: any): number {
  const reset =
    err?.data?.data?.rate_limit?.resetTime?.date ?? err?.data?.rate_limit?.resetTime?.date;
  const t = reset ? new Date(reset).getTime() : NaN;
  const diff = Number.isFinite(t) ? t - Date.now() : 0;
  return Math.min(30_000, Math.max(1_000, diff + 1_000));
}

async function withDgkAuthRetry<T>(vendorId: string, operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error: any) {
    if (Number(error?.status) !== 401) throw error;
    // forceDgkRefreshToken is internally deduplicated per vendor. Only retry
    // the failed operation once; validation errors must never be retried here.
    await forceDgkRefreshToken(vendorId);
    return operation();
  }
}

async function recordDgkSalesLockedOrInactive(
  vendorId: string,
  dgkVariantId: number,
  error: unknown,
) {
  try {
    await DgkVariantModel.updateMany(
      { vendorId, dgkVariantId },
      {
        $set: {
          linkageIssue: DGK_SALES_LOCKED_OR_INACTIVE_CODE,
          activationError: DGK_SALES_LOCKED_OR_INACTIVE_MESSAGE,
        },
      },
    );
  } catch (persistError) {
    logErrorLater({
      level: 'error',
      category: 'sync',
      source: 'digikala.listing-state.persist-failed',
      error: persistError,
      metadata: { vendorId, dgkVariantId },
    });
  }
  logErrorLater({
    level: 'warning',
    category: 'marketplace',
    source: 'digikala.listing-state.locked-or-inactive',
    error,
    statusCode: 400,
    message: DGK_SALES_LOCKED_OR_INACTIVE_MESSAGE,
    metadata: { vendorId, dgkVariantId, retryable: false },
  });
}

/**
 * Apply one terminal classification to every Digikala listing mutation.
 * A locked/inactive listing is a deterministic 400 and must not be retried as
 * if it were a transient transport failure.
 */
export async function runDgkListingOperation<T>(
  vendorId: string,
  dgkVariantId: number,
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isDgkSalesLockedOrInactiveError(error)) throw error;
    await recordDgkSalesLockedOrInactive(vendorId, dgkVariantId, error);
    throw asDgkSalesLockedOrInactiveError(error);
  }
}

export async function getDgkVariantUpdate(vendorId: string, barcode: string, seller_stock: number) {
  const items = await DgkVariantModel.find({ vendorId, barcode });
  if (!items.length) {
    logErrorLater({
      category: 'sync',
      source: 'digikala.stock-update.missing-barcode',
      error: new Error('dgk_variant_barcode_mapping_missing'),
      metadata: { vendorId, barcode, seller_stock },
    });
    return;
  }
  if (items.length > 1) {
    const message = `dgk stock update blocked: ambiguous barcode mapping for ${vendorId}/${barcode}`;
    logErrorLater({
      category: 'sync',
      source: 'digikala.stock-update.ambiguous-barcode',
      error: new Error(message),
      metadata: {
        vendorId,
        barcode,
        seller_stock,
        matches: items.map((item) => ({
          dgkVariantId: item.dgkVariantId,
          variantId: item.variantId ? String(item.variantId) : undefined,
        })),
      },
    });
    throw new Error(message);
  }

  for (let index = 0; index < items.length; index++) {
    const { dgkVariantId } = items[index];
    // One retry budget per item, used only for 429 (rate limit).
    let lastError: unknown;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        // Stock and activation use their documented independent endpoints.
        const next_stock = normalizeMarketplaceStock(seller_stock);
        if (next_stock > 0 && items[index].archived) {
          await dgkOpenApiRequest({
            vendorId,
            method: 'PUT',
            path: ['variants', String(Math.floor(dgkVariantId)), 'archive'],
            body: { archive: false },
          });
          await DgkVariantModel.updateMany(
            { _id: items[index]._id },
            { $set: { archived: false } },
          );
        }

        logErrorLater({
          category: 'sync',
          source: 'sync.stock.digikala.info',
          error: JSON.stringify({ vendorId, barcode, seller_stock }),
        });
        const { response } = await executeMarketplaceMutation({
          execute: () =>
            withReferencePriceRepair(vendorId, dgkVariantId, () =>
              dgkOpenApiRequest({
                vendorId,
                method: 'PATCH',
                path: ['variants', String(Math.floor(dgkVariantId)), 'seller-stock'],
                body: { seller_stock: next_stock },
              }),
            ),
          readback: () =>
            dgkOpenApiRequest({
              vendorId,
              method: 'GET',
              path: ['variants', String(Math.floor(dgkVariantId)), 'seller-stock'],
            }),
          matches: (candidate) => extractReadBackStock(candidate.data) === next_stock,
          describeMismatch: (candidate) =>
            `digikala_stock_readback_mismatch:${dgkVariantId}:${next_stock}:${extractReadBackStock(candidate.data) ?? 'missing'}`,
          attempts: 3,
          baseDelayMs: 700,
          readbackAttempts: 6,
          readbackDelayMs: 1000,
        });
        // Stock synchronization and activation are separate operations. A stock
        // push must not trigger Digikala's activation validation (size guide,
        // images, listing rules), otherwise a valid stock PATCH is reported as
        // digikala.stock-update HTTP 400.
        await DgkVariantModel.updateMany(
          { _id: items[index]._id },
          {
            $set: {
              quantity: next_stock,
              lastIntendedSellerStock: next_stock,
              lastStockPushedAt: new Date(),
            },
            $unset: { linkageIssue: '', activationError: '' },
          },
        );

        const rateLimit = (response as any)?.data?.rate_limit ?? {};
        const current = Number(rateLimit.current ?? 1);
        const max = Number(rateLimit.max ?? 1);
        const resetTime = rateLimit.resetTime;
        const rTime = new Date(resetTime?.date || Date.now() + 6e4).getTime();
        const diffMs = Number.isFinite(rTime) ? Math.max(0, rTime - Date.now()) : 0;
        const waitMs =
          max - current > 2
            ? Math.min(1200, Math.max(250, Math.ceil(diffMs / Math.max(items.length, 1))))
            : Math.min(15000, diffMs + 1000);

        await sleep(waitMs);
        break; // success
      } catch (err: any) {
        lastError = err;
        if (isDgkSalesLockedOrInactiveError(err)) {
          await recordDgkSalesLockedOrInactive(vendorId, dgkVariantId, err);
          throw asDgkSalesLockedOrInactiveError(err);
        }
        const status = err?.status;
        if (status === 401) {
          await forceDgkRefreshToken(vendorId);
          continue;
        }
        if (status === 429 && attempt < 2) {
          await sleep(retryAfterMs(err)); // respect rate limit, then retry once
          continue;
        }
        // Previously swallowed silently — surface it so the failure isn't lost.
        // Include Digikala's response body so the exact 400 reason is visible.
        logErrorLater({
          category: 'sync',
          source: 'digikala.stock-update',
          error: err,
          statusCode: Number(status) || undefined,
          metadata: { vendorId, barcode, dgkVariantId, seller_stock, status, response: err?.data },
        });
        break;
      }
    }
    if (lastError) {
      throw lastError;
    }
  }
}

/**
 * Activate / deactivate every Digikala variant for a barcode
 * (PUT /variants/{id}/activation { activation }). Used by the per-marketplace
 * control panel.
 */
export async function getDgkActivation(vendorId: string, barcode: string, active: boolean) {
  const items = await DgkVariantModel.find({ vendorId, barcode });
  if (!items.length) {
    logErrorLater({
      category: 'sync',
      source: 'digikala.activation.missing-barcode',
      error: new Error('dgk_variant_barcode_mapping_missing'),
      metadata: { vendorId, barcode, active },
    });
    return;
  }
  if (items.length > 1) {
    const message = `dgk activation update blocked: ambiguous barcode mapping for ${vendorId}/${barcode}`;
    logErrorLater({
      category: 'sync',
      source: 'digikala.activation.ambiguous-barcode',
      error: new Error(message),
      metadata: {
        vendorId,
        barcode,
        active,
        matches: items.map((item) => ({
          dgkVariantId: item.dgkVariantId,
          variantId: item.variantId ? String(item.variantId) : undefined,
        })),
      },
    });
    throw new Error(message);
  }
  return updateDgkActivationById(vendorId, items[0].dgkVariantId, active);
}

export async function updateDgkActivationById(
  vendorId: string,
  dgkVariantId: number,
  active: boolean,
) {
  const id = Math.floor(Number(dgkVariantId));
  const cached = await DgkVariantModel.findOne(
    { vendorId, dgkVariantId: id },
    { active: 1, archived: 1, dgkProductId: 1 },
  ).lean();

  if (!active && cached?.active === false) {
    // Deactivation is idempotent. Confirm the remote state without sending a
    // second PUT, because Digikala rejects writes to a listing it already
    // reports as locked/inactive with the recurring HTTP 400.
    const observed = await runDgkListingOperation(vendorId, id, () =>
      dgkOpenApiRequest({
        vendorId,
        method: 'GET',
        path: ['variants', String(id)],
      }),
    );
    if (extractReadBackActivation((observed as any)?.data) === false) {
      return { ok: true, active: false, alreadyInactive: true, readback: { verified: true } };
    }
  }

  if (active) {
    await runDgkListingOperation(vendorId, id, () =>
      syncExistingDgkSizeGuide(vendorId, id, cached?.dgkProductId),
    );
    if (cached?.archived) {
      await runDgkListingOperation(vendorId, id, () =>
        dgkOpenApiRequest({
          vendorId,
          method: 'PUT',
          path: ['variants', String(id), 'archive'],
          body: { archive: false },
        }),
      );
      await DgkVariantModel.updateMany(
        { vendorId, dgkVariantId: id },
        { $set: { archived: false } },
      );
    }
  }
  // Digikala validates the whole variant on an activation write too, so a
  // variant whose selling price drifted outside the reference-price window was
  // rejected here as well. Repair the price and retry once.
  await runDgkListingOperation(vendorId, id, () =>
    executeMarketplaceMutation({
      execute: () =>
        withReferencePriceRepair(vendorId, id, () =>
          dgkOpenApiRequest({
            vendorId,
            method: 'PUT',
            path: ['variants', String(id), 'activation'],
            body: { activation: active },
          }),
        ),
      readback: () =>
        dgkOpenApiRequest({
          vendorId,
          method: 'GET',
          path: ['variants', String(id)],
        }),
      matches: (candidate) => extractReadBackActivation(candidate.data) === active,
      describeMismatch: (candidate) =>
        `digikala_activation_readback_mismatch:${id}:${active}:${extractReadBackActivation(candidate.data) ?? 'missing'}`,
      attempts: 3,
      baseDelayMs: 700,
      readbackAttempts: 6,
      readbackDelayMs: 1000,
    }),
  );
  await DgkVariantModel.updateMany({ vendorId, dgkVariantId: id }, { $set: { active } });
  return { ok: true, active };
}

/**
 * Some existing Digikala footwear variants already carry a size guide, but
 * the activation endpoint still rejects them until the guide is written on
 * the variant. Reuse only values returned by Digikala itself; never infer
 * measurements from a displayed size label.
 */
async function syncExistingDgkSizeGuide(vendorId: string, id: number, productId?: number) {
  let source = 'variant';
  const result = await dgkOpenApiRequest({
    vendorId,
    method: 'GET',
    path: ['variants', String(id)],
  });
  const raw = (result as any)?.data ?? result;
  const data = raw?.data ?? raw;
  let sizes = findSizeValues(data);
  if (!sizes.length && Number.isFinite(Number(productId)) && Number(productId) > 0) {
    source = 'product-edit';
    const product = await dgkOpenApiRequest({
      vendorId,
      method: 'GET',
      path: ['product-edit', String(productId)],
    });
    sizes = findSizeValues((product as any)?.data, id);
  }
  const validSizes = sizes.filter(
    (item: any) =>
      item &&
      item.id !== undefined &&
      item.value !== undefined &&
      item.value !== null &&
      String(item.value).trim() !== '',
  );
  if (!validSizes.length) {
    logErrorLater({
      level: 'warning',
      category: 'marketplace',
      source: 'digikala.size-guide.lookup',
      message: `راهنمای سایز معتبر برای فعال‌سازی تنوع ${id} پیدا نشد.`,
      metadata: { vendorId, dgkVariantId: id, dgkProductId: productId, source, sizeCount: 0 },
    });
    return { applied: false, reason: 'size_guide_not_present' };
  }

  await dgkOpenApiRequest({
    vendorId,
    method: 'PUT',
    path: ['variants', String(id)],
    body: { sizes: validSizes },
  });
  logErrorLater({
    level: 'info',
    category: 'marketplace',
    source: 'digikala.size-guide.auto-applied',
    message: `راهنمای سایز موجود دیجی‌کالا برای تنوع ${id} ثبت شد.`,
    metadata: { vendorId, dgkVariantId: id, sizeCount: validSizes.length },
  });
  return { applied: true, sizeCount: validSizes.length };
}

function findSizeValues(value: any, variantId?: number): any[] {
  const candidates = [
    value?.sizes,
    value?.size_guide?.sizes,
    value?.sizeGuide?.sizes,
    value?.product_data?.sizes,
    value?.product_data?.size_guide?.sizes,
    value?.product_data?.sizeGuide?.sizes,
  ];
  const direct = candidates.find((candidate) => Array.isArray(candidate));
  if (direct?.length) return direct;
  const variants = [value?.variants, value?.product_data?.variants].find(Array.isArray) ?? [];
  const matching = variants.find((item: any) =>
    [item?.id, item?.variant_id, item?.product_variant_id].some(
      (candidate) => Number(candidate) === Number(variantId),
    ),
  );
  return findSizeValues(matching, variantId);
}

export async function updateDgkVariantStockById(
  vendorId: string,
  dgkVariantId: number,
  seller_stock: number,
  options: { allowInactive?: boolean } = {},
) {
  // Kept for callers compiled against the previous contract. A cached remote
  // `active:false` value is never a local permission gate anymore.
  void options;
  const cached = await DgkVariantModel.findOne(
    { vendorId, dgkVariantId },
    {
      archived: 1,
      active: 1,
      linkageIssue: 1,
      digikalaReservation: 1,
      sellerReservation: 1,
    },
  ).lean();
  const requestedStock = normalizeMarketplaceStock(seller_stock);
  // `DgkVariant.active` is a remote-state cache and may be stale after an
  // operator re-enables a listing in Digikala. It must never act as a local
  // permission gate for stock. Send the real request and classify a provider
  // rejection as remote listing state only.
  // Digikala validates seller_stock against reservations already held on the
  // listing. The site sellable amount can therefore be lower than the
  // marketplace floor (for example after an order arrives between two syncs).
  // Preserve those held units in the value sent upstream; never advertise less
  // than Digikala has reserved, and record the correction for auditability.
  // Digikala exposes two separate reservation buckets. Both are held units
  // from the seller's point of view, so the API floor is their sum, not the
  // larger bucket. Using max here caused HTTP 400 when both buckets existed.
  const reservationFloor =
    normalizeMarketplaceStock(cached?.digikalaReservation ?? 0) +
    normalizeMarketplaceStock(cached?.sellerReservation ?? 0);
  const nextStock = Math.max(requestedStock, reservationFloor);
  if (nextStock !== requestedStock) {
    logErrorLater({
      level: 'warning',
      category: 'sync',
      source: 'digikala.stock-update.reservation-floor',
      message: 'موجودی ارسالی به حداقل رزرو دیجی‌کالا افزایش یافت',
      metadata: {
        vendorId,
        dgkVariantId,
        requestedStock,
        reservationFloor,
        seller_stock: nextStock,
      },
    });
  }
  // Digikala does not accept seller_stock=0 on an active listing. The supported
  // zero-sellable operation is deactivation; use it here too so the automatic
  // sync path behaves like the admin control path and does not create a false
  // HTTP 400 failure while leaving the old quantity online.
  if (nextStock === 0) {
    await updateDgkActivationById(vendorId, dgkVariantId, false);
    await DgkVariantModel.updateMany(
      { vendorId, dgkVariantId },
      {
        $set: {
          active: false,
          quantity: 0,
          lastIntendedSellerStock: 0,
          lastStockPushedAt: new Date(),
        },
      },
    );
    return {
      ok: true,
      stock: 0,
      active: false,
      deactivated: true,
      readback: { verified: true, observedStock: 0 },
    };
  }
  if (nextStock > 0 && cached?.archived) {
    await runDgkListingOperation(vendorId, dgkVariantId, () =>
      dgkOpenApiRequest({
        vendorId,
        method: 'PUT',
        path: ['variants', String(Math.floor(dgkVariantId)), 'archive'],
        body: { archive: false },
      }),
    );
    await DgkVariantModel.updateMany({ vendorId, dgkVariantId }, { $set: { archived: false } });
  }
  let response: { data: PatchResponse };
  try {
    response = await runDgkListingOperation(vendorId, dgkVariantId, () =>
      withDgkTransientRetry(() =>
        withDgkAuthRetry(vendorId, () =>
          withReferencePriceRepair(vendorId, dgkVariantId, async () => {
            const response = await dgkOpenApiRequest({
              vendorId,
              method: 'PATCH',
              path: ['variants', String(Math.floor(dgkVariantId)), 'seller-stock'],
              body: { seller_stock: nextStock },
            });
            return response as { data: PatchResponse };
          }),
        ),
      ),
    );
  } catch (error: any) {
    // Keep the upstream body: a 400 can mean a removed/blocked listing or a
    // seller-side rule. The aggregate order log only has the generic message.
    logErrorLater({
      category: 'sync',
      source: 'digikala.stock-update',
      error,
      statusCode: Number(error?.status) || undefined,
      metadata: {
        vendorId,
        dgkVariantId,
        seller_stock: nextStock,
        status: error?.status,
        response: error?.data,
      },
    });
    const errorText = dgkErrorText(error);
    if (isDgkApprovedImageRequiredError(error)) {
      await updateDgkActivationById(vendorId, dgkVariantId, false);
      await DgkVariantModel.updateMany(
        { vendorId, dgkVariantId },
        { $set: { active: false, quantity: 0, lastIntendedSellerStock: 0 } },
      );
      logErrorLater({
        level: 'warning',
        category: 'sync',
        source: 'digikala.stock-update.image-required',
        message: 'تنوع دیجی‌کالا به‌دلیل نداشتن تصویر تأییدشده غیرفعال شد',
        metadata: { vendorId, dgkVariantId, seller_stock: nextStock },
      });
      return {
        ok: false,
        stock: 0,
        active: false,
        blocked: 'approved_image_required',
        readback: { verified: false, pending: true },
      };
    }
    // Digikala can answer 400 marketplace.stock.not.updated.zero when the
    // listing is already at zero. Treat that as idempotent success only after
    // read-back; this stops endless retries without hiding a real mismatch.
    if (errorText.includes('marketplace.stock.not.updated.zero')) {
      try {
        const observedStock = await withDgkAuthRetry(vendorId, () =>
          verifyDgkStockReadBack(vendorId, dgkVariantId, nextStock),
        );
        await DgkVariantModel.updateMany(
          { vendorId, dgkVariantId },
          {
            $set: {
              quantity: nextStock,
              lastIntendedSellerStock: nextStock,
              lastStockPushedAt: new Date(),
            },
            $unset: { linkageIssue: '', activationError: '' },
          },
        );
        return {
          ok: true,
          stock: nextStock,
          observedStock,
          idempotent: true,
          readback: { verified: true, observedStock },
        };
      } catch {
        throw error;
      }
    }
    throw error;
  }
  // A response-shape surprise must never roll back the local ledger after a
  // confirmed 2xx — read rate-limit fields defensively.
  const rateLimit = (response as any)?.data?.rate_limit ?? {};
  const current = Number(rateLimit.current ?? 1);
  const max = Number(rateLimit.max ?? 1);
  const resetTime = rateLimit.resetTime;

  const echoedStock = extractReadBackStock((response as any)?.data);
  if (echoedStock !== undefined && echoedStock !== nextStock) {
    throw new Error(`digikala_stock_readback_mismatch:${nextStock}:${echoedStock}`);
  }

  const observedStock = await withDgkAuthRetry(vendorId, () =>
    verifyDgkStockReadBack(vendorId, dgkVariantId, nextStock),
  );

  await DgkVariantModel.updateMany(
    { vendorId, dgkVariantId },
    {
      $set: {
        quantity: nextStock,
        lastIntendedSellerStock: nextStock,
        lastStockPushedAt: new Date(),
      },
      $unset: { linkageIssue: '', activationError: '' },
    },
  );

  // A stock push must never change a listing's active state. Activation is an
  // explicit manager action through updateDgkActivationById/getDgkActivation.

  return {
    ok: true,
    rate_limit: { current, max, resetTime },
    stock: nextStock,
    observedStock,
    readback: { verified: true, observedStock },
  };
}

interface PatchResponse {
  selling_stock?: number;
  marketplace_seller_stock?: number;
  dk_warehouse_stock?: number;
  digikala_reservation?: number;
  seller_reservation?: number;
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

function extractReadBackStock(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, Math.floor(value));
  if (!value || typeof value !== 'object') return undefined;
  const row = value as Record<string, unknown>;
  for (const key of ['marketplace_seller_stock', 'seller_stock', 'selling_stock', 'stock']) {
    const numeric = Number(row[key]);
    if (Number.isFinite(numeric)) return Math.max(0, Math.floor(numeric));
  }
  for (const key of ['data', 'result', 'item', 'variant']) {
    const nested = extractReadBackStock(row[key]);
    if (nested !== undefined) return nested;
  }
  return undefined;
}

function extractReadBackActivation(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (!value || typeof value !== 'object') return undefined;
  const row = value as Record<string, unknown>;
  for (const key of [
    'active',
    'is_active',
    'isActive',
    'activation',
    'seller_active',
    'is_seller_active',
    'selling_active',
  ]) {
    if (typeof row[key] === 'boolean') return row[key];
  }
  for (const key of ['data', 'result', 'item', 'variant']) {
    const nested = extractReadBackActivation(row[key]);
    if (nested !== undefined) return nested;
  }
  return undefined;
}

async function verifyDgkStockReadBack(vendorId: string, dgkVariantId: number, expected: number) {
  let readBack;
  try {
    readBack = await pollMarketplaceReadback({
      read: () =>
        dgkOpenApiRequest({
          vendorId,
          method: 'GET',
          path: ['variants', String(Math.floor(dgkVariantId)), 'seller-stock'],
        }),
      matches: (candidate) => extractReadBackStock(candidate.data) === expected,
      attempts: 6,
      delayMs: process.env.NODE_ENV === 'test' ? 10 : 1000,
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'marketplace read-back mismatch') {
      const observed = (error as Error & { observed?: any }).observed;
      const actual = extractReadBackStock(observed?.data);
      throw new Error(`digikala_stock_readback_mismatch:${expected}:${actual ?? 'missing'}`);
    }
    throw error;
  }
  const actual = extractReadBackStock(readBack.data);
  if (actual === undefined) {
    throw new Error(`digikala_stock_readback_missing:${dgkVariantId}`);
  }
  if (actual !== expected) {
    throw new Error(`digikala_stock_readback_mismatch:${expected}:${actual}`);
  }
  return actual;
}
