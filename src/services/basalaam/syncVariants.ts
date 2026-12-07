import ProductModel from '@/models/catalog/Product';
import DgkVariantModel from '@/models/digikala/variants';

import BslVariantModel, { ensureBslVariantIndexes } from '@/models/basalaam/variants';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
  toMarketplaceStockQuantity,
} from '@/lib/inventory-state';
import { bslGetProducts } from './products';
import { logErrorLater } from '@/observability/error-log';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeMarketplaceSku(value: unknown) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value)
    .replace(/[\u200c\u200d\u200e\u200f\ufeff]/g, '')
    .replace(/[\u06f0-\u06f9]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[\u0660-\u0669]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .trim();
}

/**
 * Basalam's API is in ریال; we store/show تومان everywhere (like Digikala/site).
 * Confirmed by observation: prices landed 1/10 when تومان was sent raw. Convert
 * ریال → تومان on the way in (÷10), and ×10 on the way out (see updateVarinat).
 */
function bslRialsToToman(value: unknown) {
  return Math.round((Number(value) || 0) / 10);
}

function matchText(value: unknown): string {
  return String(value ?? '')
    .replace(/[\u200c\u200d\u200e\u200f\ufeff]/g, '')
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('fa-IR');
}

function attributeMatchKey(
  title: unknown,
  values: Array<{ property?: { title?: unknown }; value?: { title?: unknown } }> = [],
) {
  const relevant = values
    .map((item) => {
      const key = matchText(item.property?.title);
      if (!key.includes('رنگ') && !key.includes('سایز') && !key.includes('اندازه')) return null;
      return `${key}:${matchText(item.value?.title)}`;
    })
    .filter((value): value is string => Boolean(value))
    .sort();
  return relevant.length ? `${matchText(title)}|${relevant.join('|')}` : '';
}

function siteAttributeMatchKey(
  title: unknown,
  values: Array<{ key?: unknown; value?: unknown }> = [],
) {
  const relevant = values
    .map((item) => {
      const key = matchText(item.key);
      if (!key.includes('رنگ') && key !== 'color' && !key.includes('سایز') && key !== 'size')
        return null;
      const raw =
        item.value && typeof item.value === 'object'
          ? ((item.value as { name?: unknown; title?: unknown }).name ??
            (item.value as { title?: unknown }).title)
          : item.value;
      return `${key}:${matchText(raw)}`;
    })
    .filter((value): value is string => Boolean(value))
    .sort();
  return relevant.length ? `${matchText(title)}|${relevant.join('|')}` : '';
}

type SiteLink = {
  productId?: unknown;
  variantId?: unknown;
  barcode?: string;
  siteStock?: number;
  sitePrice?: number;
};
type VariantProperty = { property?: { title?: unknown }; value?: { title?: unknown } };

type SiteLinkResolution = {
  link: SiteLink | null;
  reason?:
    | 'missing_sku'
    | 'code_not_found'
    | 'ambiguous_site_code'
    | 'ambiguous_digikala_code'
    | 'ambiguous_digikala_variant';
};

export const dkpVariantNo = (rawSku: string): string | null => {
  const sku = normalizeMarketplaceSku(rawSku);
  if (!/^dkp(?:[-_/\s]|$)/i.test(sku)) return null;
  const groups = sku.match(/\d+/g);
  return groups?.at(-1) ?? null;
};

/**
 * Build a synchronous site-link resolver for a WHOLE page of Basalam products in
 * a handful of batched queries (was one findOne PER variant + extra queries per
 * dkp- sku, which made the sync crawl). Matching rules are unchanged:
 *   1) site variant whose barcode/sku equals the Basalam sku, else
 *   2) for dkp-* skus, the last segment as a site variant `sku`, else
 *   3) that segment as a Digikala variant id → its linked site variant.
 */
async function buildPageResolver(
  products: { title?: string; variant?: { sku?: string; id: number }[]; sku?: string }[],
): Promise<(sku: string, title?: string, properties?: VariantProperty[]) => SiteLinkResolution> {
  const codes = new Set<string>();
  const variantNos = new Set<string>();
  const note = (raw: unknown) => {
    const n = normalizeMarketplaceSku(raw);
    if (!n) return;
    codes.add(n);
    const no = dkpVariantNo(n);
    if (no) variantNos.add(no);
  };
  for (const p of products) {
    if (p.variant?.length)
      for (const v of p.variant)
        note(normalizeMarketplaceSku(v.sku) || normalizeMarketplaceSku(p.sku) || String(v.id));
    else note(p.sku);
  }

  const proj = {
    _id: 1,
    title: 1,
    'variants._id': 1,
    'variants.barcode': 1,
    'variants.sku': 1,
    'variants.inventory.quantity': 1,
    'variants.inventory.baseQuantity': 1,
    'variants.inventory.reservations': 1,
    'variants.price.amount': 1,
    'variants.attributeValues': 1,
  } as const;
  const stockOf = (v: any) =>
    toMarketplaceStockQuantity(
      computeSellableQuantity({
        baseQuantity: getInventoryBaseQuantity(v?.inventory),
        reservations: getInventoryReservations(v?.inventory),
      }),
    );
  const priceOf = (v: any) => Math.max(0, Math.floor(Number(v?.price?.amount ?? 0)) || 0);

  // 1) direct barcode/sku matches (keyed by the matched code, so the stored
  //    barcode stays exactly what we matched — same as before).
  const byCode = new Map<string, SiteLink>();
  const ambiguousSiteCodes = new Set<string>();
  const byAttribute = new Map<string, SiteLink>();
  const ambiguousAttributes = new Set<string>();
  const addUniqueLink = (
    target: Map<string, SiteLink>,
    ambiguous: Set<string>,
    code: string,
    link: SiteLink,
  ) => {
    if (ambiguous.has(code)) return;
    const existing = target.get(code);
    if (existing && String(existing.variantId) !== String(link.variantId)) {
      target.delete(code);
      ambiguous.add(code);
      return;
    }
    if (!existing) target.set(code, link);
  };
  const codeList = [...codes];
  const productTitles = [...new Set(products.map((product) => product.title).filter(Boolean))];
  if (codeList.length) {
    const ps = await ProductModel.find(
      {
        $or: [
          ...(codeList.length
            ? [{ 'variants.barcode': { $in: codeList } }, { 'variants.sku': { $in: codeList } }]
            : []),
          ...(productTitles.length ? [{ title: { $in: productTitles } }] : []),
        ],
      },
      proj,
    ).lean();
    for (const p of ps)
      for (const v of (p as any).variants ?? []) {
        const link = (code: string): SiteLink => ({
          productId: p._id,
          variantId: v._id,
          barcode: code,
          siteStock: stockOf(v),
          sitePrice: priceOf(v),
        });
        if (v.barcode && codes.has(v.barcode))
          addUniqueLink(byCode, ambiguousSiteCodes, v.barcode, link(v.barcode));
        if (v.sku && codes.has(v.sku))
          addUniqueLink(byCode, ambiguousSiteCodes, v.sku, link(v.sku));
        const attributeKey = siteAttributeMatchKey(p.title, v.attributeValues);
        if (attributeKey)
          addUniqueLink(byAttribute, ambiguousAttributes, attributeKey, link(v.barcode || v.sku));
      }
  }

  // 2) dkp variant-number → site variant by sku.
  const byVariantSku = new Map<string, SiteLink>();
  const ambiguousVariantSkus = new Set<string>();
  // 3) dkp variant-number → Digikala variant → site variant.
  const byDgk = new Map<string, SiteLink>();
  const ambiguousDgkVariantIds = new Set<string>();
  // Digikala seller code → linked site variant. Many Basalam SKUs are copied
  // from Digikala's supplier_code rather than being a dkp-* identifier.
  const byDgkBarcode = new Map<string, SiteLink>();
  const ambiguousDgkBarcodes = new Set<string>();
  const noList = [...variantNos];
  if (noList.length || codeList.length) {
    const vs = await ProductModel.find({ 'variants.sku': { $in: noList } }, proj).lean();
    for (const p of vs)
      for (const v of (p as any).variants ?? []) {
        if (v.sku && variantNos.has(v.sku))
          addUniqueLink(byVariantSku, ambiguousVariantSkus, v.sku, {
            productId: p._id,
            variantId: v._id,
            barcode: v.barcode ?? v.sku,
            siteStock: stockOf(v),
            sitePrice: priceOf(v),
          });
      }

    const dgkRows = await DgkVariantModel.find(
      {
        $or: [
          ...(noList.length ? [{ dgkVariantId: { $in: noList.map(Number) } }] : []),
          ...(codeList.length ? [{ barcode: { $in: codeList } }] : []),
        ],
      },
      { dgkVariantId: 1, variantId: 1, productId: 1, barcode: 1 },
    ).lean();
    const dgkVariantIds = dgkRows.map((r) => r.variantId).filter(Boolean);
    const stockByVariantId = new Map<string, number>();
    const priceByVariantId = new Map<string, number>();
    if (dgkVariantIds.length) {
      const sps = await ProductModel.find(
        { 'variants._id': { $in: dgkVariantIds } },
        { 'variants._id': 1, 'variants.inventory.quantity': 1, 'variants.price.amount': 1 },
      ).lean();
      for (const p of sps)
        for (const v of (p as any).variants ?? []) {
          stockByVariantId.set(String(v._id), stockOf(v));
          priceByVariantId.set(String(v._id), priceOf(v));
        }
    }
    for (const r of dgkRows) {
      if (!r.variantId) continue;
      const link = {
        productId: r.productId,
        variantId: r.variantId,
        barcode: r.barcode,
        siteStock: stockByVariantId.get(String(r.variantId)),
        sitePrice: priceByVariantId.get(String(r.variantId)),
      };
      addUniqueLink(byDgk, ambiguousDgkVariantIds, String(r.dgkVariantId), link);
      const barcode = normalizeMarketplaceSku(r.barcode);
      if (barcode && codes.has(barcode)) {
        addUniqueLink(byDgkBarcode, ambiguousDgkBarcodes, barcode, link);
      }
    }
  }

  return (sku: string, title?: string, properties?: VariantProperty[]): SiteLinkResolution => {
    const n = normalizeMarketplaceSku(sku);
    if (!n) return { link: null, reason: 'missing_sku' };
    if (ambiguousSiteCodes.has(n)) return { link: null, reason: 'ambiguous_site_code' };
    if (byCode.has(n)) return { link: byCode.get(n)! };
    const attributeKey = attributeMatchKey(title, properties);
    if (attributeKey) {
      if (ambiguousAttributes.has(attributeKey))
        return { link: null, reason: 'ambiguous_site_code' };
      if (byAttribute.has(attributeKey)) return { link: byAttribute.get(attributeKey)! };
    }
    if (ambiguousDgkBarcodes.has(n)) {
      return { link: null, reason: 'ambiguous_digikala_code' };
    }
    if (byDgkBarcode.has(n)) return { link: byDgkBarcode.get(n)! };
    const no = dkpVariantNo(n);
    if (no && ambiguousVariantSkus.has(no)) {
      return { link: null, reason: 'ambiguous_site_code' };
    }
    if (no && byVariantSku.has(no)) return { link: byVariantSku.get(no)! };
    if (no && ambiguousDgkVariantIds.has(no)) {
      return { link: null, reason: 'ambiguous_digikala_variant' };
    }
    if (no && byDgk.has(no)) return { link: byDgk.get(no)! };
    return { link: null, reason: 'code_not_found' };
  };
}

export async function getBslVariantSync(vendorId: string) {
  await ensureBslVariantIndexes();

  // Heal historical over-linking: records with no sku must not carry a site
  // link (the old empty-sku match attached hundreds of unrelated products to a
  // single variant). Clear those links up-front so the panel is correct even
  // before each record re-syncs.
  await BslVariantModel.updateMany(
    {
      vendorId,
      variantId: { $ne: null },
      $or: [{ sku: '' }, { sku: null }, { sku: { $exists: false } }],
    },
    {
      $set: {
        variantId: null,
        productId: null,
        barcode: null,
        linkageIssue: 'missing_sku',
      },
    },
  );

  let page = 1;
  let pages = 1;
  const failures: unknown[] = [];

  while (page <= pages) {
    let pageResult;
    try {
      pageResult = await bslGetProducts(vendorId, page, 100);
    } catch (fetchErr: any) {
      // Preserve completed pages, but fail the run so the scheduler retries and
      // monitoring never reports a partial vendor scan as successful.
      console.error('bsl page fetch failed', vendorId, page, fetchErr?.message ?? fetchErr);
      failures.push(fetchErr);
      break;
    }
    const { data, total_page, page: responsePage } = pageResult;
    if (!Array.isArray(data)) {
      throw new Error(`basalam_products_page_invalid:${vendorId}:${page}`);
    }
    const parsedTotalPages = Number(total_page);
    if (!Number.isInteger(parsedTotalPages) || parsedTotalPages < 0) {
      throw new Error(`basalam_products_pagination_invalid:${vendorId}:${page}`);
    }
    if (responsePage !== undefined && Number(responsePage) !== page) {
      throw new Error(`basalam_products_page_mismatch:${vendorId}:${page}:${responsePage}`);
    }
    pages = parsedTotalPages;

    try {
      // One query for which page records already carried a link, and one
      // bulkWrite for the whole page instead of two ops per variation.
      const existingRows = await BslVariantModel.find(
        { vendorId, bslProductId: { $in: data.map((d) => d.id) } },
        { bslProductId: 1, bslVariantId: 1, variantId: 1, price: 1, specialPrice: 1 },
      ).lean();
      const existingMap = new Map(
        existingRows.map((r) => [`${r.bslProductId}:${r.bslVariantId}`, r.variantId]),
      );
      // NOTE: Basalam price/discount are stored on the Basalam record (for
      // display) but NEVER pushed to the SITE price — the site price is owned
      // solely by the site. So there is no price/discount → site pull.
      const ops: any[] = [];
      const observedStockDrifts: Array<{
        barcode: string;
        expectedStock: number;
        observedStock: number;
      }> = [];
      const observedPriceDrifts: Array<{
        barcode: string;
        expectedPrice: number;
        observedPrice: number;
      }> = [];

      // One batched resolver for the whole page instead of per-variant queries.
      const resolveSiteLink = await buildPageResolver(data);

      for (let index = 0; index < data.length; index++) {
        const {
          title,
          id,
          variant,
          inventory: stock,
          sku,
          primary_price,
          price: productDiscountedPrice,
        } = data[index];

        if (variant?.length) {
          for (const item of variant) {
            const ownSku = normalizeMarketplaceSku(item.sku);
            const itemSku = ownSku || normalizeMarketplaceSku(sku) || String(item.id);
            // Link a variation ONLY by its own sku. Falling back to the PRODUCT
            // sku would link EVERY variation of a multi-variation product to the
            // same site variant (the bug: 4 Basalam variations matched one site
            // variant). Allow the product-sku fallback only for a single-variation
            // product, where it's unambiguous.
            const matchSku = ownSku || (variant.length === 1 ? normalizeMarketplaceSku(sku) : '');

            try {
              let inventory: any = {
                bslProductId: id,
                bslVariantId: item.id,
                quantity: toMarketplaceStockQuantity(item.stock),
                displayName: title.concat(
                  ` | ${item.properties.map((x) => `${x.property.title}: ${x.value.title}`).join(', ')}`,
                ),
                vendorId,
                sku: itemSku,
                price: bslRialsToToman(item.primary_price || primary_price),
                // Discounted price when Basalam's `price` is below `primary_price`.
                specialPrice:
                  item.price && item.primary_price && item.price < item.primary_price
                    ? bslRialsToToman(item.price)
                    : 0,
                // Default to UNLINKED; only set on a real match. Without
                // this, an empty sku matched the first site variant with an
                // empty barcode and linked hundreds of unrelated Basalam
                // products to it. Defaulting to null also clears stale bad
                // links on the next re-sync.
                productId: null,
                variantId: null,
                barcode: itemSku || null,
              };

              let siteStock: number | undefined;

              const resolution = matchSku
                ? resolveSiteLink(matchSku, title, item.properties)
                : ({ link: null, reason: 'missing_sku' } satisfies SiteLinkResolution);
              const link = resolution.link;
              inventory.linkageIssue = link ? null : resolution.reason;
              if (link?.variantId) {
                if (link.siteStock !== undefined) siteStock = link.siteStock;
                inventory = {
                  ...inventory,
                  productId: link.productId,
                  variantId: link.variantId,
                  barcode: link.barcode ?? inventory.barcode,
                };
              }

              const filter = {
                vendorId,
                bslProductId: inventory.bslProductId,
                bslVariantId: inventory.bslVariantId,
              };
              const existingVariantId = existingMap.get(
                `${inventory.bslProductId}:${inventory.bslVariantId}`,
              );

              ops.push({ updateOne: { filter, update: { $set: inventory }, upsert: true } });

              // A scheduled catalog pull is observe-only. It may discover a
              // newly-linked row or a stock mismatch, but it must not overwrite
              // a provider-side value without an explicit operator action.
              if (
                inventory.variantId &&
                inventory.barcode &&
                siteStock !== undefined &&
                (!existingVariantId || toMarketplaceStockQuantity(item.stock) !== siteStock)
              ) {
                observedStockDrifts.push({
                  barcode: inventory.barcode,
                  expectedStock: siteStock,
                  observedStock: toMarketplaceStockQuantity(item.stock),
                });
              }
              if (
                inventory.variantId &&
                inventory.barcode &&
                link?.sitePrice &&
                link.sitePrice > 0 &&
                Number.isFinite(Number(inventory.price)) &&
                Number(inventory.price) !== Number(link.sitePrice)
              ) {
                observedPriceDrifts.push({
                  barcode: inventory.barcode,
                  expectedPrice: Number(link.sitePrice),
                  observedPrice: Number(inventory.price),
                });
              }
            } catch (err) {
              console.error('bsl save variant error:', err);
            }
          }
        } else {
          const productSku = normalizeMarketplaceSku(sku);
          let inventory: any = {
            bslProductId: id,
            bslVariantId: null,
            quantity: toMarketplaceStockQuantity(stock),
            displayName: title,
            vendorId,
            sku: productSku,
            price: bslRialsToToman(primary_price),
            specialPrice:
              productDiscountedPrice && primary_price && productDiscountedPrice < primary_price
                ? bslRialsToToman(productDiscountedPrice)
                : 0,
            // Default to UNLINKED (see note above) so an empty sku never
            // links to an arbitrary site variant and stale links self-clear.
            productId: null,
            variantId: null,
            barcode: productSku || null,
          };

          let siteStock: number | undefined;

          const resolution = productSku
            ? resolveSiteLink(productSku, title)
            : ({ link: null, reason: 'missing_sku' } satisfies SiteLinkResolution);
          const link = resolution.link;
          inventory.linkageIssue = link ? null : resolution.reason;
          if (link?.variantId) {
            if (link.siteStock !== undefined) siteStock = link.siteStock;
            inventory = {
              ...inventory,
              productId: link.productId,
              variantId: link.variantId,
              barcode: link.barcode ?? inventory.barcode,
            };
          }

          const filter = {
            vendorId,
            bslProductId: inventory.bslProductId,
            bslVariantId: inventory.bslVariantId,
          };
          const existingVariantId = existingMap.get(
            `${inventory.bslProductId}:${inventory.bslVariantId}`,
          );

          ops.push({ updateOne: { filter, update: { $set: inventory }, upsert: true } });

          if (
            inventory.variantId &&
            inventory.barcode &&
            siteStock !== undefined &&
            (!existingVariantId || toMarketplaceStockQuantity(stock) !== siteStock)
          ) {
            observedStockDrifts.push({
              barcode: inventory.barcode,
              expectedStock: siteStock,
              observedStock: toMarketplaceStockQuantity(stock),
            });
          }
          if (
            inventory.variantId &&
            inventory.barcode &&
            link?.sitePrice &&
            link.sitePrice > 0 &&
            Number.isFinite(Number(inventory.price)) &&
            Number(inventory.price) !== Number(link.sitePrice)
          ) {
            observedPriceDrifts.push({
              barcode: inventory.barcode,
              expectedPrice: Number(link.sitePrice),
              observedPrice: Number(inventory.price),
            });
          }
        }
      }

      if (ops.length) {
        try {
          await BslVariantModel.bulkWrite(ops, { ordered: false });
        } catch (err) {
          console.error(
            'bsl variant bulk write failed',
            vendorId,
            err instanceof Error ? err.message : err,
          );
        }
      }

      // Remove STALE variation records: when a Basalam product changes shape
      // (e.g. its variations are removed → becomes single), the old variation
      // rows used to linger linked to a site variant (seen: 4 dead variations all
      // on one site variant). For each product, delete records whose bslVariantId
      // is no longer among the live ones (single product → keep only the null
      // record).
      const delOps = data.map((d) => ({
        deleteMany: {
          filter: {
            vendorId,
            bslProductId: d.id,
            bslVariantId: { $nin: d.variant?.length ? d.variant.map((v) => v.id) : [null] },
          },
        },
      }));
      if (delOps.length) {
        try {
          await BslVariantModel.bulkWrite(delOps, { ordered: false });
        } catch (err) {
          console.error('bsl stale-variant cleanup failed', vendorId, err);
        }
      }

      if (observedStockDrifts.length || observedPriceDrifts.length) {
        logErrorLater({
          level: 'warning',
          category: 'inventory',
          source: 'basalaam.catalog-sync.drift-observed',
          message: 'اختلاف باسلام در همگام‌سازی کاتالوگ مشاهده شد؛ اصلاح خودکار انجام نشد.',
          metadata: {
            vendorId,
            mutationMode: 'observe',
            stockDriftCount: observedStockDrifts.length,
            priceDriftCount: observedPriceDrifts.length,
            stockDrifts: observedStockDrifts.slice(0, 50),
            priceDrifts: observedPriceDrifts.slice(0, 50),
          },
        });
      }
    } catch (pageErr: any) {
      // A processing error on one page is logged and skipped so the rest of the
      // vendor still syncs.
      console.error('bsl page processing failed', vendorId, page, pageErr?.message ?? pageErr);
      failures.push(pageErr);
    }

    await new Promise((res) => setTimeout(res, 250));

    page += 1;
  }

  if (failures.length) {
    throw new AggregateError(
      failures,
      `basalam_variant_sync_incomplete:${vendorId}:${failures.length}`,
    );
  }
}
