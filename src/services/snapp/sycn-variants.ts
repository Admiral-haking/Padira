import ProductModel from '@/models/catalog/Product';

import { snpGetProducts, snpGetVendors } from '@/snapp/api';
import SnapVariantModel, { ensureSnpVariantIndexes } from '@/models/snapp/variants';
import { snappProductMoneyToToman } from '@/snapp/utils/price';
import { logErrorLater } from '@/observability/error-log';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';
import { normalizeMarketplaceStock } from '@/services/marketplace/validation';
import {
  buildSnappExternalDriftObservation,
  type SnappExternalDriftObservation,
} from './external-drift';

export async function snpSyncVariants(vendorId: string) {
  await ensureSnpVariantIndexes();
  const { data } = await snpGetVendors(vendorId);

  return Promise.all(
    data.map(async ({ id }) => {
      let page = 1;
      let pages = 1;
      try {
        while (page <= pages) {
          const {
            data: products,
            meta: {
              pagination: { total_pages },
            },
          } = await snpGetProducts(vendorId, id, page);

          page++;

          if (products.length) {
            // Resolve the whole page in a few queries instead of two per
            // product — far fewer DB round-trips on a large catalog.
            const skus = Array.from(new Set(products.map((p) => p.sku).filter(Boolean)));

            const [siteProducts, existingRows] = await Promise.all([
              skus.length
                ? ProductModel.find(
                    { 'variants.barcode': { $in: skus } },
                    {
                      _id: 1,
                      'variants._id': 1,
                      'variants.barcode': 1,
                      'variants.inventory.quantity': 1,
                      'variants.inventory.baseQuantity': 1,
                      'variants.inventory.reservations': 1,
                      'variants.price.amount': 1,
                    },
                  ).lean()
                : Promise.resolve([]),
              SnapVariantModel.find(
                { vendorId, barcode: { $in: skus } },
                { snpProductId: 1, storeId: 1, barcode: 1, variantId: 1 },
              ).lean(),
            ]);

            // NOTE: a Snapp-side price/discount change is stored on the Snapp
            // record only (shown under the Snapp sub-variant) and must NOT change
            // the SITE price (owner decision: Snapp is not a price source). So
            // there is no Snapp → site propagation here. Digikala remains the
            // two-way price reference.

            // barcode -> site-owned identity and expected values. The expected
            // values are only used to observe provider drift; they never grant
            // permission to write back to SnappShop.
            const byBarcode = new Map<
              string,
              {
                productId: unknown;
                variantId: unknown;
                expectedStock: number;
                expectedPrice?: number;
              }
            >();
            const ambiguousBarcodes = new Set<string>();
            for (const p of siteProducts) {
              for (const v of p.variants ?? []) {
                if (!v.barcode) continue;
                if (byBarcode.has(v.barcode)) {
                  byBarcode.delete(v.barcode);
                  ambiguousBarcodes.add(v.barcode);
                  continue;
                }
                if (!ambiguousBarcodes.has(v.barcode)) {
                  byBarcode.set(v.barcode, {
                    productId: p._id,
                    variantId: v._id,
                    expectedStock: computeSellableQuantity({
                      baseQuantity: getInventoryBaseQuantity(v.inventory),
                      reservations: getInventoryReservations(v.inventory),
                    }),
                    expectedPrice: Number.isFinite(Number(v.price?.amount))
                      ? Number(v.price.amount)
                      : undefined,
                  });
                }
              }
            }
            const linkedByBarcode = new Map<string, string[]>();
            for (const row of existingRows) {
              const barcode = String((row as any).barcode || '').trim();
              if (!barcode || !row.variantId) continue;
              const ids = linkedByBarcode.get(barcode) ?? [];
              ids.push(String(row.snpProductId));
              linkedByBarcode.set(barcode, ids);
            }
            const claimedBarcodes = new Set<string>();
            const observedDrifts: Array<{
              observation: SnappExternalDriftObservation;
              productId: string;
              displayName: string;
            }> = [];

            const ops = products.map((snpProduct) => {
              const sku = String(snpProduct.sku || '').trim();
              const linked = linkedByBarcode.get(sku) ?? [];
              const canonicalId =
                linked.length === 1
                  ? linked[0]
                  : linked.length > 1
                    ? null
                    : !claimedBarcodes.has(sku)
                      ? String(snpProduct.id)
                      : null;
              if (canonicalId) {
                claimedBarcodes.add(sku);
              }
              const match =
                canonicalId === String(snpProduct.id) && !ambiguousBarcodes.has(sku)
                  ? byBarcode.get(sku)
                  : undefined;
              if (match) {
                const observation = buildSnappExternalDriftObservation({
                  vendorId,
                  storeId: String(id),
                  sku,
                  expectedStock: match.expectedStock,
                  observedStock: normalizeMarketplaceStock(snpProduct.stock),
                  expectedPrice: match.expectedPrice,
                  observedPrice: snappProductMoneyToToman(snpProduct.price),
                });
                if (observation) {
                  observedDrifts.push({
                    observation,
                    productId: String(match.productId),
                    displayName: String(snpProduct.title || sku),
                  });
                }
              }
              return {
                updateOne: {
                  filter: { vendorId, snpProductId: snpProduct.id },
                  update: {
                    $set: {
                      productId: match?.productId ?? null,
                      variantId: match?.variantId ?? null,
                      barcode: snpProduct.sku,
                      snpProductId: snpProduct.id,
                      storeId: String(id),
                      quantity: normalizeMarketplaceStock(snpProduct.stock),
                      displayName: snpProduct.title,
                      vendorId,
                      price: snappProductMoneyToToman(snpProduct.price),
                      specialPrice: snpProduct.discount?.special_price
                        ? snappProductMoneyToToman(snpProduct.discount.special_price)
                        : undefined,
                    },
                  },
                  upsert: true,
                },
              };
            });

            await SnapVariantModel.bulkWrite(ops, { ordered: false });

            const stockDrifts = observedDrifts.filter((item) =>
              item.observation.labels.includes('stock_mismatch'),
            );
            const priceDrifts = observedDrifts.filter((item) =>
              item.observation.labels.includes('price_mismatch'),
            );
            if (stockDrifts.length) {
              logErrorLater({
                level: 'warning',
                category: 'inventory',
                source: 'marketplace.inventory.external-change.stock-mismatch',
                message: 'مغایرت موجودی اسنپ‌شاپ مشاهده شد؛ اصلاح خودکار انجام نشد.',
                metadata: {
                  platform: 'snapp',
                  vendorId,
                  storeId: String(id),
                  mutationMode: 'observe',
                  count: stockDrifts.length,
                  rows: stockDrifts.slice(0, 50),
                },
              });
            }
            if (priceDrifts.length) {
              logErrorLater({
                level: 'warning',
                category: 'inventory',
                source: 'marketplace.inventory.external-change.price-mismatch',
                message: 'مغایرت قیمت اسنپ‌شاپ مشاهده شد؛ اصلاح خودکار انجام نشد.',
                metadata: {
                  platform: 'snapp',
                  vendorId,
                  storeId: String(id),
                  mutationMode: 'observe',
                  count: priceDrifts.length,
                  rows: priceDrifts.slice(0, 50),
                },
              });
            }
          }

          pages = total_pages;
        }
      } catch (error) {
        // Surface the failure instead of swallowing it: the queue's retry and
        // the sync summary both depend on the rejection reaching them.
        logErrorLater({
          category: 'sync',
          source: 'snapp.sync-variants',
          error,
          metadata: { vendorId, storeId: id, page },
        });
        throw error;
      }
    }),
  );
}
