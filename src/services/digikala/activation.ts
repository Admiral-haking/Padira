import DgkVariantModel from '@/models/digikala/variants';
import { logErrorLater } from '@/observability/error-log';
import { updateDgkActivationById, updateDgkVariantStockById } from './veriant-update';
import {
  marketplaceSiteVariantPolicyFailure,
  resolveMarketplaceStockCeiling,
} from '@/services/inventory/marketplace-stock-policy';

export type DgkActivationOutcome = {
  active: boolean;
  /** Stock value pushed to Digikala alongside the activation change. */
  pushedStock?: number;
  /** Set when the activation succeeded without a stock push, and why. */
  skippedStockReason?: string;
};

/**
 * Activate / deactivate a Digikala variant **and keep its advertised stock in
 * step with the new state**.
 *
 * Flipping activation on its own left the listing in a state Digikala rejects or
 * shows as unsellable:
 *  - activating a variant whose seller stock is 0 makes Digikala refuse the
 *    activation (it validates the whole variant), and an active listing with no
 *    stock is the exact oversell this panel fights;
 *  - deactivating left the previous stock advertised on the listing.
 *
 * So: push the safe site stock before activating, flip the state, then push 0
 * after deactivating. The number pushed is the same ceiling the proxy enforces
 * (`available + safety buffer`, never a raw site quantity), and a
 * reference-price rejection is repaired and retried once inside the push.
 *
 * Deactivation is always allowed — even for a frozen/inactive site variant —
 * because turning a listing off is the safe direction.
 */
export async function applyDgkActivation({
  vendorId,
  dgkVariantId,
  active,
  syncStock = true,
  enforcePolicy = true,
}: {
  vendorId: string;
  dgkVariantId: number;
  active: boolean;
  syncStock?: boolean;
  enforcePolicy?: boolean;
}): Promise<DgkActivationOutcome> {
  const id = Math.floor(Number(dgkVariantId));
  if (!Number.isFinite(id) || id <= 0) {
    throw new Error('شناسه تنوع دیجی‌کالا معتبر نیست');
  }

  let pushedStock: number | undefined;
  let skippedStockReason: string | undefined;

  if (syncStock && !active) {
    pushedStock = 0;
  }

  if (syncStock && active) {
    const listing = await DgkVariantModel.findOne(
      { vendorId, dgkVariantId: id },
      { variantId: 1, barcode: 1, quantity: 1 },
    ).lean();
    if (!listing) throw new Error('این تنوع دیجی‌کالا در نگاشت سایت پیدا نشد');

    // The marketplace cache is an observation, not the source of truth. Using
    // its zero value here made activation a no-op even when the site had stock.
    // Resolve the reservation-aware site ceiling so activation and regular
    // stock sync obey exactly the same safety policy.
    const site = await resolveMarketplaceStockCeiling({ variantId: listing.variantId });
    const policyFailure = marketplaceSiteVariantPolicyFailure(site);
    if (policyFailure) {
      throw Object.assign(new Error(policyFailure.message), {
        status: policyFailure.status,
        code: policyFailure.code,
        action: policyFailure.action,
        frozenReason: policyFailure.frozenReason,
      });
    }
    if (site.ceiling <= 0) {
      skippedStockReason = 'موجودی امن سایت صفر است؛ فعال‌سازی بدون موجودی انجام نشد.';
      pushedStock = 0;
    } else {
      pushedStock = site.ceiling;
    }
  }

  if (active && pushedStock !== undefined) {
    if (pushedStock > 0) {
      // Stock first: Digikala validates the variant and refuses to activate a
      // listing it considers empty.
      await updateDgkVariantStockById(vendorId, id, pushedStock, { allowInactive: true });
    } else {
      logErrorLater({
        level: 'warning',
        category: 'marketplace',
        source: 'digikala.activation.no-safe-stock',
        message: `${skippedStockReason} (تنوع ${id})`,
        metadata: { vendorId, dgkVariantId: id },
      });
      throw new Error(skippedStockReason ?? 'موجودی امن سایت صفر است؛ فعال‌سازی ممکن نیست.');
    }
  }

  if (!active && syncStock) {
    // The stock helper performs the provider-supported deactivation and writes
    // zero in one operation. Calling the activation endpoint first caused two
    // provider mutations and a second read-back for every deactivation.
    await updateDgkVariantStockById(vendorId, id, 0);
  } else {
    await updateDgkActivationById(vendorId, id, active);
  }

  return { active, pushedStock, skippedStockReason };
}
