import { logErrorLater } from '@/observability/error-log';
import { dgkOpenApiRequest } from './open-api';

/**
 * Digikala rejects a stock/price write when the variant's selling price sits
 * outside the reference-price window:
 *
 *   «قیمت فروش باید در بازه قیمت مرجع باشد»
 *   "selling price must be in the reference price range"
 *
 * The selling price is not part of a stock push, but Digikala validates the
 * whole variant, so a variant whose price drifted away from the reference price
 * can never receive a stock update. Recover by writing the reference price back
 * (`price_list` → `PATCH /variants/selling-price`) and retrying the original
 * request once.
 */

const REFERENCE_PRICE_ERROR_PATTERN =
  /قیمت\s*فروش\s*باید\s*در\s*بازه\s*قیمت\s*مرجع|reference\s*price|price\s*must\s*be\s*(in|within)/i;

function safeJson(value: unknown) {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** True when an upstream failure is Digikala's reference-price rejection. */
export function isReferencePriceError(error: unknown): boolean {
  if (!error) return false;
  const record = error as Record<string, unknown>;
  for (const part of [record.message, record.data, record.response]) {
    if (part == null) continue;
    const text = typeof part === 'string' ? part : safeJson(part);
    if (text && REFERENCE_PRICE_ERROR_PATTERN.test(text)) return true;
  }
  return false;
}

export type PriceRepairResult =
  | { repaired: true; reference: number; previous: number }
  | { repaired: false; reason: 'not_found' | 'already_reference' | 'no_reference_price' };

/**
 * Sets the variant's selling price to Digikala's reference price when the two
 * differ. Returns `repaired: true` only when a write actually happened.
 */
export async function repairSellingPriceToReference(
  vendorId: string,
  dgkVariantId: number,
): Promise<PriceRepairResult> {
  const id = Math.floor(Number(dgkVariantId));
  if (!Number.isFinite(id) || id <= 0) return { repaired: false, reason: 'not_found' };

  const detail = await dgkOpenApiRequest<any>({
    vendorId,
    method: 'GET',
    path: ['variants', String(id)],
  });
  const variant = detail?.data?.data ?? detail?.data ?? detail ?? {};
  const reference = Number(variant?.price_list ?? 0);
  const current = Number(variant?.price_sale ?? 0);
  if (!(reference > 0)) return { repaired: false, reason: 'no_reference_price' };
  if (current === reference) return { repaired: false, reason: 'already_reference' };

  await dgkOpenApiRequest({
    vendorId,
    method: 'PATCH',
    path: ['variants', 'selling-price'],
    body: {
      variant_id: id,
      selling_price: reference,
      credit_increase_percentage: Number(variant?.credit_increase_percentage ?? 0),
    },
  });

  return { repaired: true, reference, previous: current };
}

/**
 * Runs `operation`; when Digikala rejects it for the reference-price rule, the
 * selling price is reset to the reference price and the operation is retried
 * exactly once. Both the repair and a repeated failure are recorded so the
 * admin panel shows what happened.
 */
export async function withReferencePriceRepair<T>(
  vendorId: string,
  dgkVariantId: number,
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isReferencePriceError(error)) throw error;

    let repair: PriceRepairResult;
    try {
      repair = await repairSellingPriceToReference(vendorId, dgkVariantId);
    } catch (repairError) {
      logErrorLater({
        category: 'sync',
        source: 'digikala.price-repair',
        error: repairError,
        metadata: { vendorId, dgkVariantId },
      });
      throw error;
    }

    if (!repair.repaired) {
      logErrorLater({
        level: 'warning',
        category: 'sync',
        source: 'digikala.price-repair',
        message:
          repair.reason === 'already_reference'
            ? 'قیمت فروش برابر قیمت مرجع است اما دیجی‌کالا همچنان درخواست را رد می‌کند'
            : 'قیمت مرجع برای این تنوع در دسترس نیست؛ اصلاح خودکار قیمت انجام نشد',
        error,
        statusCode: 400,
        metadata: { vendorId, dgkVariantId, reason: repair.reason },
      });
      throw error;
    }

    logErrorLater({
      level: 'warning',
      category: 'sync',
      source: 'digikala.price-repair',
      message: `قیمت فروش به قیمت مرجع اصلاح شد (${repair.previous} → ${repair.reference}) و درخواست دوباره ارسال شد`,
      metadata: { vendorId, dgkVariantId, previous: repair.previous, reference: repair.reference },
    });

    try {
      return await operation();
    } catch (retryError) {
      logErrorLater({
        category: 'sync',
        source: 'digikala.price-repair',
        message: 'پس از اصلاح قیمت به قیمت مرجع، درخواست دوباره رد شد',
        error: retryError,
        metadata: { vendorId, dgkVariantId, reference: repair.reference },
      });
      throw retryError;
    }
  }
}
