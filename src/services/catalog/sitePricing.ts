import type { OfferModel, SitePriceModel, VariantSchema } from '@/models/catalog/Product';
import { currentSiteKey, normalizeSiteKey } from '@/services/settings/siteScope';

/**
 * Per-site price resolution.
 *
 * پادیرا and پادیرا share one catalog but price it independently. A variant
 * carries `sitePrices: [{ site, amount, costPrice?, offer? }]`; `variant.price` is
 * the base — what the marketplaces are fed and the fallback when a site has no
 * entry (a brand-new import, or a variant created before the backfill migration).
 *
 * Two resolvers live here on purpose. `resolveSitePrice` runs in JS; `sitePriceExpr`
 * emits the SAME rule as a Mongo aggregation expression. Listing, sorting and
 * filtering happen in the pipeline while the card renders from JS — if the two ever
 * disagree, a shopper sees one price on the grid and another on the product page.
 * Change them together.
 */

/** A variant shape loose enough for lean/aggregated docs as well as hydrated ones. */
export interface PricedVariant {
  price: Pick<VariantSchema['price'], 'amount'> & { costPrice?: number };
  sitePrices?: SitePriceModel[] | null;
  offer?: OfferModel | null;
}

export interface ResolvedPrice {
  amount: number;
  costPrice?: number;
  offer?: OfferModel;
  /** True when the site had its own entry; false when the base price was used. */
  isSiteSpecific: boolean;
}

function findEntry(variant: PricedVariant, siteKey: string): SitePriceModel | undefined {
  const key = normalizeSiteKey(siteKey);
  const entries = variant.sitePrices;
  if (!Array.isArray(entries) || entries.length === 0) return undefined;
  return entries.find((entry) => entry && normalizeSiteKey(String(entry.site ?? '')) === key);
}

/**
 * The price `siteKey` sells this variant at, falling back to the base price.
 *
 * A matching site entry owns both fields independently. Legacy variants without
 * an entry still use the shared price and offer as their fallback.
 */
export function resolveSitePrice(
  variant: PricedVariant,
  siteKey: string = currentSiteKey(),
): ResolvedPrice {
  const entry = findEntry(variant, siteKey);
  const amount = Number(entry?.amount);

  // A zero/negative site amount is an incomplete override, not a free item.
  // Fall back to the catalog base price until the site price is repaired.
  if (entry && Number.isFinite(amount) && amount > 0) {
    return {
      amount,
      costPrice: entry.costPrice ?? variant.price?.costPrice,
      offer: entry.offer ?? undefined,
      isSiteSpecific: true,
    };
  }

  return {
    amount: Number(variant.price?.amount ?? 0) || 0,
    costPrice: variant.price?.costPrice,
    offer: variant.offer ?? undefined,
    isSiteSpecific: false,
  };
}

/** Whether an offer is running at `now`. Shared by the JS and pipeline resolvers. */
export function isOfferActive(offer: OfferModel | undefined | null, now: Date): boolean {
  if (!offer) return false;
  const amount = Number(offer.amount);
  if (!Number.isFinite(amount) || amount <= 0) return false;
  if (offer.startsAt && now < new Date(offer.startsAt)) return false;
  if (offer.endsAt && now > new Date(offer.endsAt)) return false;
  return true;
}

/** Base price minus any running discount, for `siteKey`. Never negative. */
export function resolveSiteFinalPrice(
  variant: PricedVariant,
  now: Date = new Date(),
  siteKey: string = currentSiteKey(),
): number {
  const { amount, offer } = resolveSitePrice(variant, siteKey);
  const rawDiscount = isOfferActive(offer, now) ? Number(offer?.amount ?? 0) || 0 : 0;
  // A discount equal to or above the base price is malformed for this store.
  // Never publish a zero-price item from bad promotion data.
  const discount = rawDiscount > 0 && rawDiscount < amount ? rawDiscount : 0;
  return amount > 0 ? amount - discount : 0;
}

/**
 * `resolveSitePrice(...).amount` as a Mongo expression, for use inside `$map`/
 * `$filter` stages where `variableName` is the bound variant (default `$$variant`).
 */
export function sitePriceExpr(
  siteKey: string = currentSiteKey(),
  variableName = '$$variant',
): Record<string, unknown> {
  const key = normalizeSiteKey(siteKey);
  const entry = {
    $first: {
      $filter: {
        input: { $ifNull: [`${variableName}.sitePrices`, []] },
        as: 'sp',
        cond: { $eq: ['$$sp.site', key] },
      },
    },
  };

  return {
    $let: {
      vars: { entry },
      in: {
        $cond: [
          { $gt: [{ $ifNull: ['$$entry.amount', 0] }, 0] },
          '$$entry.amount',
          { $ifNull: [`${variableName}.price.amount`, 0] },
        ],
      },
    },
  };
}

/**
 * The discount amount that applies to `siteKey`, as a Mongo expression. Mirrors the
 * offer fallback in {@link resolveSitePrice}: site offer, else the shared one.
 * Time windows are deliberately NOT evaluated here — the existing pipelines compare
 * raw `offer.amount` too, so this stays consistent with them.
 */
export function siteOfferExpr(
  siteKey: string = currentSiteKey(),
  variableName = '$$variant',
): Record<string, unknown> {
  const key = normalizeSiteKey(siteKey);
  const entry = {
    $first: {
      $filter: {
        input: { $ifNull: [`${variableName}.sitePrices`, []] },
        as: 'sp',
        cond: { $eq: ['$$sp.site', key] },
      },
    },
  };

  return {
    $let: {
      vars: { entry, amount: sitePriceExpr(key, variableName) },
      in: {
        $let: {
          vars: {
            discount: {
              $cond: [
                { $ne: ['$$entry', null] },
                { $ifNull: ['$$entry.offer.amount', 0] },
                { $ifNull: [`${variableName}.offer.amount`, 0] },
              ],
            },
          },
          in: {
            $cond: [
              {
                $and: [
                  { $gt: ['$$discount', 0] },
                  { $gt: ['$$amount', 0] },
                  { $lt: ['$$discount', '$$amount'] },
                ],
              },
              '$$discount',
              0,
            ],
          },
        },
      },
    },
  };
}

/**
 * Dot-path to the amount a `$match`/`$sort` should use for `siteKey`.
 *
 * Mongo cannot sort on a computed fallback, so callers that sort or range-filter
 * must `$addFields` the resolved value with {@link sitePriceExpr} first. This helper
 * exists for the simple case where the caller has already done that.
 */
export const RESOLVED_PRICE_FIELD = 'resolvedSitePrice';
export const RESOLVED_OFFER_FIELD = 'resolvedSiteOffer';
