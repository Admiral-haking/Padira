import { Types } from 'mongoose';
import ProductModel from '@/models/catalog/Product';
import ProductTypeModel, { ProductTypeDocument } from '@/models/catalog/ProductType';
import DgkVariantModel, { ensureDgkVariantIndexes } from '@/models/digikala/variants';
import { logDgkExternalStockChange } from '@/services/observability/marketplace-inventory-log';
import { syncLinkedVariantToServices } from '@/services/sync/service-stock';
import { setVariantDigikalaReservation } from '@/services/inventory/variant-inventory-state';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
  normalizeInventoryReservationQuantity,
  roundInventoryQuantity,
} from '@/lib/inventory-state';
import { mapConcurrent, PUSH_CONCURRENCY } from '@/sync/concurrency';
import { normalizeMarketplaceStock } from '@/services/marketplace/validation';
import { shouldQueueAutomaticExternalStockRepair } from '@/services/marketplace/external-drift-policy';
import { dgkGetVariants } from './get-variants';
import { parseDgkRateLimitResetMs } from './open-api';

export type DgkVariantSyncChanges = {
  touchedVariantIds: string[];
  pushVariantIds: string[];
};

export type DgkVariantSyncOptions = {
  /**
   * Restore high-confidence provider-side stock edits during the same sync.
   * Explicitly setting this to false keeps the pull observe-only.
   */
  autoRepairExternalStock?: boolean;
};

export function totalDgkRowReservations(
  rows: Array<{ digikalaReservation?: unknown; sellerReservation?: unknown }>,
) {
  const sharedDigikalaReservation = rows.reduce(
    (maximum, row) =>
      Math.max(maximum, normalizeInventoryReservationQuantity(row.digikalaReservation)),
    0,
  );
  const independentSellerReservations = rows.reduce(
    (total, row) => total + normalizeInventoryReservationQuantity(row.sellerReservation),
    0,
  );
  return roundInventoryQuantity(sharedDigikalaReservation + independentSellerReservations);
}

/**
 * Rebuild the site's Digikala ledger from every linked row after all vendors have
 * persisted. This makes the operation absolute/idempotent and avoids last-write-
 * wins when one site variant is sold through multiple Digikala rows or vendors.
 */
export async function reconcileDgkVariantReservations(
  touchedVariantIds: string[],
  requestedPushVariantIds: string[] = [],
) {
  const objectIds = Array.from(new Set(touchedVariantIds))
    .filter((id) => Types.ObjectId.isValid(id))
    .map((id) => new Types.ObjectId(id));
  if (!objectIds.length) {
    return { checked: 0, changed: 0, pushed: 0, failed: 0 };
  }

  const [reservationTotals, products] = await Promise.all([
    DgkVariantModel.aggregate([
      { $match: { variantId: { $in: objectIds } } },
      {
        $group: {
          _id: '$variantId',
          sharedDigikalaReservation: { $max: { $ifNull: ['$digikalaReservation', 0] } },
          independentSellerReservations: {
            $sum: { $max: [{ $ifNull: ['$sellerReservation', 0] }, 0] },
          },
        },
      },
      {
        $project: {
          reservation: {
            $add: ['$sharedDigikalaReservation', '$independentSellerReservations'],
          },
        },
      },
    ]),
    ProductModel.find(
      { 'variants._id': { $in: objectIds } },
      {
        'variants._id': 1,
        'variants.barcode': 1,
        'variants.inventory': 1,
      },
    ).lean(),
  ]);

  const selected = new Set(objectIds.map(String));
  const totalByVariant = new Map(
    reservationTotals.map((row) => [
      String(row._id),
      normalizeInventoryReservationQuantity(row.reservation),
    ]),
  );
  const siteRows = products.flatMap((product) =>
    (product.variants ?? [])
      .filter((variant) => selected.has(String(variant._id)))
      .map((variant) => ({
        variantId: String(variant._id),
        barcode: variant.barcode,
        inventory: variant.inventory,
      })),
  );
  const changed = new Set<string>();
  const ledgerFailed = new Set<string>();
  const ledgerResults = await mapConcurrent(siteRows, PUSH_CONCURRENCY, async (row) => {
    const current = getInventoryReservations(row.inventory).digikala;
    const target = totalByVariant.get(row.variantId) ?? 0;
    if (current === target) return;
    const available = await setVariantDigikalaReservation(row.variantId, target);
    if (available === undefined) throw new Error(`site_variant_missing:${row.variantId}`);
    changed.add(row.variantId);
  });
  ledgerResults.forEach((result, index) => {
    if (result.status === 'rejected') ledgerFailed.add(siteRows[index].variantId);
  });

  const pushIds = Array.from(new Set([...requestedPushVariantIds, ...changed])).filter(
    (id) => selected.has(id) && !ledgerFailed.has(id),
  );
  const pushProducts = pushIds.length
    ? await ProductModel.find(
        { 'variants._id': { $in: pushIds.map((id) => new Types.ObjectId(id)) } },
        {
          'variants._id': 1,
          'variants.barcode': 1,
          'variants.inventory.quantity': 1,
          'variants.inventory.baseQuantity': 1,
          'variants.inventory.reservations': 1,
        },
      ).lean()
    : [];
  const pushSet = new Set(pushIds);
  const pushRows = pushProducts.flatMap((product) =>
    (product.variants ?? [])
      .filter((variant) => pushSet.has(String(variant._id)))
      .map((variant) => ({
        variantId: String(variant._id),
        barcode: variant.barcode,
        stock: computeSellableQuantity({
          baseQuantity: getInventoryBaseQuantity(variant.inventory),
          reservations: getInventoryReservations(variant.inventory),
        }),
      })),
  );
  const pushResults = await mapConcurrent(pushRows, PUSH_CONCURRENCY, async (row) => {
    const summary = await syncLinkedVariantToServices(row.variantId, row.barcode, {
      stock: row.stock,
    });
    if (summary.failed > 0 || summary.attempted === 0) {
      throw new Error(
        summary.errors.join(' | ') || `no_linked_marketplace_target:${row.variantId}`,
      );
    }
  });
  const failures = [
    ...ledgerResults.filter((result) => result.status === 'rejected'),
    ...pushResults.filter((result) => result.status === 'rejected'),
  ];
  if (failures.length) {
    throw new AggregateError(
      failures.map((result) => (result as PromiseRejectedResult).reason),
      `digikala_reservation_reconcile_failed:${failures.length}`,
    );
  }

  return {
    checked: siteRows.length,
    changed: changed.size,
    pushed: pushRows.length,
    failed: 0,
  };
}

export async function getDgkVariantSync(
  vendorId: string,
  { autoRepairExternalStock = true }: DgkVariantSyncOptions = {},
) {
  await ensureDgkVariantIndexes();

  let page = 1;
  let pages = 1;
  const touchedVariantIds = new Set<string>();
  const pushVariantIds = new Set<string>();

  try {
    while (page <= pages) {
      const {
        items,
        pager: { total_pages, page: responsePage },
        rate_limit: { current, max, resetTime },
      } = await dgkGetVariants(vendorId, page);

      if (!Array.isArray(items)) {
        throw new Error(`digikala_variants_page_invalid:${vendorId}:${page}`);
      }
      const parsedTotalPages = Number(total_pages);
      if (!Number.isInteger(parsedTotalPages) || parsedTotalPages < 0) {
        throw new Error(`digikala_variants_pagination_invalid:${vendorId}:${page}`);
      }
      if (responsePage !== undefined && Number(responsePage) !== page) {
        throw new Error(`digikala_variants_page_mismatch:${vendorId}:${page}:${responsePage}`);
      }

      const barcodes = items.map((item) => String(item.supplier_code ?? '').trim()).filter(Boolean);
      const skus = items.map((item) => String(item.product_variant_id)).filter(Boolean);

      const productTypes = await ProductTypeModel.find().lean<ProductTypeDocument[]>();
      const products = await ProductModel.find({
        $or: [{ 'variants.sku': { $in: skus } }, { 'variants.barcode': { $in: barcodes } }],
      });
      const siteCandidatesByCode = new Map<
        string,
        Array<{ product: (typeof products)[number]; variant: any }>
      >();
      const wantedCodes = new Set([...skus, ...barcodes]);
      for (const candidateProduct of products) {
        for (const candidateVariant of candidateProduct.variants ?? []) {
          for (const code of [candidateVariant.sku, candidateVariant.barcode]) {
            if (!code || !wantedCodes.has(code)) continue;
            const rows = siteCandidatesByCode.get(code) ?? [];
            if (!rows.some((row) => String(row.variant._id) === String(candidateVariant._id))) {
              rows.push({ product: candidateProduct, variant: candidateVariant });
              siteCandidatesByCode.set(code, rows);
            }
          }
        }
      }

      // Which records already carried a site link (so we only push initial
      // stock for newly-linked ones). One query for the whole page.
      const pageVariantIds = items.map((i) => i.product_variant_id);
      const existingRows = await DgkVariantModel.find(
        { vendorId, dgkVariantId: { $in: pageVariantIds } },
        {
          dgkVariantId: 1,
          variantId: 1,
          productId: 1,
          price: 1,
          promotionPrice: 1,
          quantity: 1,
          digikalaReservation: 1,
          sellerReservation: 1,
          lastIntendedSellerStock: 1,
        },
      ).lean();
      const linkedBefore = new Set(
        existingRows.filter((r) => r.variantId).map((r) => Number(r.dgkVariantId)),
      );
      const existingByVariantId = new Map(existingRows.map((r) => [Number(r.dgkVariantId), r]));
      existingRows.forEach((row) => {
        if (row.variantId) touchedVariantIds.add(String(row.variantId));
      });
      // NOTE: marketplace price/discount changes are stored on the Digikala
      // record (for display) but NEVER pushed to the SITE price — the site price
      // is owned solely by the site. So there is no price/discount → site pull.
      // Baseline row hold. Both API fields are distinct parts of the reservation
      // and therefore both participate in the site ledger and branch add-back.
      const previousReservation = new Map(
        existingRows.map((r) => [
          Number(r.dgkVariantId),
          r.digikalaReservation === undefined && r.sellerReservation === undefined
            ? undefined
            : totalDgkRowReservations([r]),
        ]),
      );

      // Collect DB writes and push the whole page in one bulkWrite.
      const ops: any[] = [];

      for (let index = 0; index < items.length; index++) {
        const {
          supplier_code,
          marketplace_seller_stock,
          product_variant_id,
          product_id,
          title,
          price_sale,
          price_list,
          promotion_price,
          is_in_promotion,
          image_src,
          product_url,
          digikala_reservation,
          seller_reservation,
          warehouse_stock,
          on_the_way_stock,
          active,
          is_archived,
        } = items[index];

        const dgkSku = String(product_variant_id);
        const supplierCode = String(supplier_code ?? '').trim();
        const candidates = [
          ...(siteCandidatesByCode.get(dgkSku) ?? []),
          ...(supplierCode ? (siteCandidatesByCode.get(supplierCode) ?? []) : []),
        ].filter(
          (candidate, candidateIndex, all) =>
            all.findIndex(
              (other) => String(other.variant._id) === String(candidate.variant._id),
            ) === candidateIndex,
        );
        const product = candidates.length === 1 ? candidates[0].product : undefined;
        const variant = candidates.length === 1 ? candidates[0].variant : undefined;
        const linkageIssue =
          candidates.length > 1
            ? 'ambiguous_site_code'
            : candidates.length === 0
              ? 'code_not_found'
              : null;
        const localStock = computeSellableQuantity({
          baseQuantity: getInventoryBaseQuantity(variant?.inventory),
          reservations: getInventoryReservations(variant?.inventory),
        });

        let match: any;

        if (product && variant) {
          const type = productTypes.find((t) => `${t._id}` === `${product.productTypeId}`);
          const attrTitle = variant.attributeValues
            .map((item: any) => {
              if (item.key === 'weightGrams') return '';
              const attribute = type?.attributes.find((x) => x.key === item.key);
              return `${attribute?.label || item.key}: ${item.key === 'color' ? (item.value as any).name : item.value}`;
            })
            .filter((x: string) => !!x);

          match = {
            attributeValues: variant.attributeValues,
            barcode: variant.barcode || supplierCode,
            mediaId: variant.mediaIds?.[0] && `${variant.mediaIds?.[0]}`,
            price: variant.price.amount,
            productId: `${product._id}`,
            quantity: localStock,
            sku: variant.sku,
            trackingUnit: variant.inventory.trackingUnit,
            variantId: `${variant._id}`,
            displayName: `${product.title} ${attrTitle.join(' | ')}`,
            slug: product.slug,
          };
        }

        ops.push({
          updateOne: {
            filter: { vendorId, dgkProductId: product_id, dgkVariantId: product_variant_id },
            update: {
              $set: {
                // Explicit nulls clear a stale site link when a formerly matched
                // SKU/barcode no longer exists. Mongoose strips undefined values,
                // which previously left the old wrong link in place forever.
                productId: match?.productId ?? null,
                variantId: match?.variantId ?? null,
                barcode: match?.barcode || supplierCode,
                linkageIssue,
                quantity: normalizeMarketplaceStock(marketplace_seller_stock),
                active: active !== false,
                displayName: title,
                imageUrl: image_src || undefined,
                productUrl:
                  product_url ||
                  (product_id ? `https://www.digikala.com/product/dkp-${product_id}` : undefined),
                vendorId,
                price: price_sale / 10,
                // Read-only display fields: reference/market price (ریال→تومان),
                // active promotion price, and reservation counts.
                referencePrice: price_list ? Math.floor(Number(price_list) / 10) : undefined,
                promotionPrice:
                  is_in_promotion && promotion_price
                    ? Math.floor(Number(promotion_price) / 10)
                    : undefined,
                digikalaReservation: Number(digikala_reservation) || 0,
                sellerReservation: Number(seller_reservation) || 0,
                warehouseStock: Math.max(0, Number(warehouse_stock) || 0),
                onTheWayStock: Math.max(0, Number(on_the_way_stock) || 0),
                // Archived is a separate axis from active: Digikala refuses to
                // activate an archived listing, so knowing this is what stops
                // the restock path retrying a call that can never succeed.
                archived: is_archived === true,
              },
            },
            upsert: true,
          },
        });

        const resolvedBarcode = match?.barcode || supplierCode;
        const rowReservation = totalDgkRowReservations([
          {
            digikalaReservation: digikala_reservation,
            sellerReservation: seller_reservation,
          },
        ]);
        const expectedSellerStock = localStock;
        const previousRow = existingByVariantId.get(product_variant_id);
        const previousCachedStock =
          previousRow?.quantity === undefined
            ? undefined
            : Math.max(0, Number(previousRow.quantity) || 0);
        const lastIntendedSellerStock =
          previousRow?.lastIntendedSellerStock === undefined
            ? undefined
            : Math.max(0, Number(previousRow.lastIntendedSellerStock) || 0);
        const normalizedMarketplaceSellerStock =
          normalizeMarketplaceStock(marketplace_seller_stock);
        const reservationUnchanged =
          previousReservation.get(product_variant_id) !== undefined &&
          previousReservation.get(product_variant_id) === rowReservation;
        const externalStockMismatch =
          match?.variantId &&
          linkedBefore.has(product_variant_id) &&
          previousCachedStock !== undefined &&
          normalizedMarketplaceSellerStock !== expectedSellerStock &&
          normalizedMarketplaceSellerStock !== lastIntendedSellerStock;
        const autoRepairScheduled =
          autoRepairExternalStock &&
          shouldQueueAutomaticExternalStockRepair({
            mappingVerified: Boolean(match?.variantId && linkageIssue === null),
            linkedBefore: linkedBefore.has(product_variant_id),
            reservationUnchanged,
            previousCachedStock,
            marketplaceSellerStock: normalizedMarketplaceSellerStock,
            expectedSellerStock,
            lastIntendedSellerStock,
          });
        if (externalStockMismatch || autoRepairScheduled) {
          logDgkExternalStockChange({
            productId: match.productId,
            variantId: match.variantId,
            productTitle: product?.title,
            variantDisplayName: match.displayName,
            barcode: resolvedBarcode,
            vendorId,
            dgkVariantId: product_variant_id,
            siteAvailableStock: localStock,
            sellerReservation: Math.max(0, Number(seller_reservation) || 0),
            expectedSellerStock,
            marketplaceSellerStock: normalizedMarketplaceSellerStock,
            previousCachedStock,
            lastIntendedSellerStock,
            autoRepairScheduled,
          });
          if (autoRepairScheduled) pushVariantIds.add(String(match.variantId));
        }
        if (!linkedBefore.has(product_variant_id) && match?.variantId && resolvedBarcode) {
          pushVariantIds.add(String(match.variantId));
        }

        if (match?.variantId) {
          const siteVariantId = String(match.variantId);
          touchedVariantIds.add(siteVariantId);
          if (previousReservation.get(product_variant_id) !== rowReservation) {
            pushVariantIds.add(siteVariantId);
          }
        }
      }

      if (ops.length) {
        try {
          await DgkVariantModel.bulkWrite(ops, { ordered: false });
        } catch (err) {
          console.error(
            'dgk variant bulk write failed',
            vendorId,
            err instanceof Error ? err.message : err,
          );
          throw err;
        }
      }

      // High-confidence provider-side edits are repaired through the same
      // idempotent, read-back-aware push path used for reservation changes.
      // Ambiguous mappings, missing snapshots, or a concurrent reservation
      // change remain observe-only and require explicit operator action.

      pages = parsedTotalPages;

      const resetWaitMs = parseDgkRateLimitResetMs({
        current,
        max,
        resetTime: resetTime ? { date: resetTime.date, timezone: 'Asia/Tehran' } : undefined,
      });
      const remaining = Math.max(0, Number(max) - Number(current));
      // Do not pace against a locally parsed Date. Service Hub's resetTime is
      // the seller quota authority; variant reads also keep a conservative
      // floor because the web process and sync-worker share this bucket.
      const waitMs = Math.min(
        120_000,
        Math.max(4_000, remaining > 0 ? Math.ceil(resetWaitMs / remaining) : resetWaitMs + 500),
      );

      await new Promise((res) => setTimeout(res, waitMs));

      page += 1;
    }
    return {
      touchedVariantIds: Array.from(touchedVariantIds),
      pushVariantIds: Array.from(pushVariantIds),
    } satisfies DgkVariantSyncChanges;
  } catch (err: any) {
    console.error('sync vendor failed', err?.message ?? err, err?.data);
    if (err && typeof err === 'object') {
      err.changes = {
        touchedVariantIds: Array.from(touchedVariantIds),
        pushVariantIds: Array.from(pushVariantIds),
      } satisfies DgkVariantSyncChanges;
    }
    throw err;
  }
}
