import mongoose, { Types, type ClientSession } from 'mongoose';
import { z } from 'zod';
import { revalidatePath, revalidateTag, TAGS } from '@/lib/cache';
import ProductModel, { type ProductDocument } from '@/models/catalog/Product';
import ProductTypeModel, { type AttributeDef, type ColorValue } from '@/models/catalog/ProductType';
import { buildProductValidator } from '@/catalog/validation/productZod';
import { objectIdString } from '@/catalog/validation/sharedSchemas';
import CategoryModel from '@/models/catalog/Category';
import WmsInventoryBalanceModel from '@/models/wms/WmsInventoryBalance';
import { syncLinkedVariantToServices } from '@/services/sync/service-stock';
import { sanitizeSlug } from './product-slug';
import {
  buildColorMap,
  canonicalizeColorInput,
  ensureColorValuesForInputs,
  findColorAttribute,
  normalizeColorLookup,
  type CanonicalColorResult,
} from './product-color';
import { computeSearchableText, materializeFilterableAttributes } from './product-search';
import { buildFlexibleSearchRegex } from '@/utils/text';
import { indexProduct, removeSearchDocument } from '@/services/search/searchIndex';
import { currentSiteKey, defaultSitesForNewItem } from '@/services/settings/siteScope';
import { enqueueIntegrationEvent } from '@/models/integrations/IntegrationEventOutbox';
import { resolveSiteFinalPrice } from './sitePricing';
import { logErrorLater } from '@/observability/error-log';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';

const PRODUCT_COLLECTION_PATHS = ['/products', '/store'];

function syncStockInBackground(
  variants: Array<{
    _id?: Types.ObjectId;
    barcode?: string;
    inventory?: { quantity?: number; baseQuantity?: number; reservations?: Record<string, number> };
  }>,
): void {
  const tasks = variants
    .filter((variant) => !!variant?._id)
    .map((variant) =>
      syncLinkedVariantToServices(String(variant._id), variant.barcode, {
        stock: computeSellableQuantity({
          baseQuantity: getInventoryBaseQuantity(variant.inventory as any),
          reservations: getInventoryReservations(variant.inventory as any),
        }),
      }),
    );

  if (!tasks.length) return;

  void Promise.allSettled(tasks).catch((error) => {
    console.error('Background product stock sync failed', error);
  });
}

async function revalidateCategoryPaths(categoryIds: Types.ObjectId[]): Promise<void> {
  if (!categoryIds.length) {
    return;
  }
  const categories = await CategoryModel.find({ _id: { $in: categoryIds } }, { path: 1 }).lean();
  const paths = categories
    .map((category) => category?.path)
    .filter((path): path is string => typeof path === 'string' && path.length > 0);
  if (paths.length === 0) {
    return;
  }
  await Promise.all(paths.map((path) => revalidatePath(`/category/${path}`)));
}

async function revalidateProductCaches(
  slug: string,
  categoryIds: Types.ObjectId[] = [],
): Promise<void> {
  await Promise.all([
    revalidateTag(TAGS.PRODUCT(slug)),
    revalidateTag(TAGS.CATALOG),
    revalidateTag(TAGS.PRODUCT_LIST),
    revalidateTag(TAGS.CATEGORY_TREE),
  ]);

  await Promise.all([
    revalidatePath(`/product/${slug}`),
    ...PRODUCT_COLLECTION_PATHS.map((path) => revalidatePath(path)),
  ]);

  await revalidateCategoryPaths(categoryIds);
}

/**
 * Persistence is authoritative. Search/cache refreshes are projections and
 * must not turn a successful product write into a failed form submission.
 */
async function refreshProductProjections(
  product: ProductDocument,
  categoryIds: Types.ObjectId[] = [],
): Promise<void> {
  const results = await Promise.allSettled([
    indexProduct(product),
    revalidateProductCaches(product.slug, categoryIds),
  ]);
  const failures = results.filter(
    (result): result is PromiseRejectedResult => result.status === 'rejected',
  );
  if (failures.length) {
    logErrorLater({
      level: 'error',
      category: 'system',
      source: 'catalog.product.projection-refresh',
      error: new AggregateError(
        failures.map((failure) => failure.reason),
        'product_projection_refresh_failed',
      ),
      metadata: { productId: String(product._id), slug: product.slug, failures: failures.length },
    });
  }
}

/**
 * Unit price a storefront charges, after any running discount.
 *
 * Resolves against the site being served (see `sitePricing.ts`): پادیرا and
 * پادیرا price the shared catalog independently. `siteKey` defaults to the
 * current process's site, so existing callers stay correct without changes.
 */
export function effectiveUnitPrice(
  variant: ProductDocument['variants'][number],
  now: Date = new Date(),
  siteKey: string = currentSiteKey(),
): number {
  return resolveSiteFinalPrice(variant, now, siteKey);
}

function toObjectId(id: string): Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

async function resolveBundleProductIds(
  bundleProductIds: unknown,
  currentProductId?: Types.ObjectId | string,
): Promise<Types.ObjectId[]> {
  if (!Array.isArray(bundleProductIds) || bundleProductIds.length === 0) {
    return [];
  }

  const rawValues = bundleProductIds
    .map((value) => String(value ?? '').trim())
    .filter((value) => value.length > 0);
  if (rawValues.length === 0) {
    return [];
  }

  const objectIds = rawValues.filter((value) => Types.ObjectId.isValid(value));
  const slugs = rawValues.filter((value) => !Types.ObjectId.isValid(value));

  const matchedIds = new Map<string, Types.ObjectId>();
  objectIds.forEach((value) => matchedIds.set(value, new Types.ObjectId(value)));

  if (slugs.length > 0) {
    const products = await ProductModel.find({ slug: { $in: slugs } }, { slug: 1 })
      .lean()
      .exec();
    products.forEach((product) => {
      matchedIds.set(String(product.slug), new Types.ObjectId(product._id));
    });
  }

  const missing = rawValues.filter((value) => !matchedIds.has(value));
  if (missing.length > 0) {
    throw new Error(`محصول باندل پیدا نشد: ${missing.join('، ')}`);
  }

  const currentId = currentProductId ? String(currentProductId) : null;
  const seen = new Set<string>();
  const resolved: Types.ObjectId[] = [];

  rawValues.forEach((value) => {
    const objectId = matchedIds.get(value);
    if (!objectId) return;
    const normalized = objectId.toString();
    if (currentId && normalized === currentId) {
      return;
    }
    if (seen.has(normalized)) {
      return;
    }
    seen.add(normalized);
    resolved.push(objectId);
  });

  return resolved;
}

function normalizeVariantCode(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const normalized = String(value).trim();
  return normalized.length > 0 ? normalized : undefined;
}

function assertNoDuplicateVariantIdentifiers(
  variants: Array<{ sku?: string; barcode?: string }>,
): void {
  const seenSkus = new Map<string, number>();
  const seenBarcodes = new Map<string, number>();

  variants.forEach((variant, index) => {
    const sku = normalizeVariantCode(variant.sku);
    if (sku) {
      const previous = seenSkus.get(sku);
      if (previous !== undefined) {
        throw new Error(
          `شناسه واریانت تکراری است: ${sku} در ردیف‌های ${previous + 1} و ${index + 1}`,
        );
      }
      seenSkus.set(sku, index);
    }

    const barcode = normalizeVariantCode(variant.barcode);
    if (barcode) {
      const previous = seenBarcodes.get(barcode);
      if (previous !== undefined) {
        throw new Error(
          `کد حسابداری/بارکد تکراری است: ${barcode} در ردیف‌های ${previous + 1} و ${index + 1}`,
        );
      }
      seenBarcodes.set(barcode, index);
    }
  });
}

async function assertVariantIdentifiersAvailable(
  variants: Array<{ sku?: string; barcode?: string }>,
  excludeProductId?: Types.ObjectId | string,
): Promise<void> {
  const skus = Array.from(
    new Set(variants.map((variant) => normalizeVariantCode(variant.sku)).filter(Boolean)),
  ) as string[];
  const barcodes = Array.from(
    new Set(variants.map((variant) => normalizeVariantCode(variant.barcode)).filter(Boolean)),
  ) as string[];

  const or: Record<string, unknown>[] = [];
  if (skus.length) {
    or.push({ 'variants.sku': { $in: skus } });
  }
  if (barcodes.length) {
    or.push({ 'variants.barcode': { $in: barcodes } });
  }
  if (!or.length) return;

  const query: Record<string, unknown> = { $or: or };
  if (excludeProductId) {
    query._id = {
      $ne:
        typeof excludeProductId === 'string'
          ? new Types.ObjectId(excludeProductId)
          : excludeProductId,
    };
  }

  const conflicts = await ProductModel.find(query, { title: 1, slug: 1, variants: 1 }).lean();
  for (const product of conflicts) {
    for (const variant of product.variants ?? []) {
      const sku = normalizeVariantCode(variant.sku);
      if (sku && skus.includes(sku)) {
        throw new Error(
          `شناسه واریانت تکراری است: ${sku} قبلاً در محصول «${product.title}» ثبت شده است`,
        );
      }
      const barcode = normalizeVariantCode(variant.barcode);
      if (barcode && barcodes.includes(barcode)) {
        throw new Error(
          `کد حسابداری/بارکد تکراری است: ${barcode} قبلاً در محصول «${product.title}» ثبت شده است`,
        );
      }
    }
  }
}

function preserveExistingVariantIds<
  T extends { _id?: Types.ObjectId; sku?: string; barcode?: string },
>(
  variants: T[],
  existingVariants: ProductDocument['variants'],
): Array<T & { _id?: Types.ObjectId }> {
  const byId = new Map<string, ProductDocument['variants'][number]>();
  const bySku = new Map<string, ProductDocument['variants'][number]>();
  const byBarcode = new Map<string, ProductDocument['variants'][number]>();

  existingVariants.forEach((variant) => {
    byId.set(variant._id.toString(), variant);
    const sku = normalizeVariantCode(variant.sku);
    const barcode = normalizeVariantCode(variant.barcode);
    if (sku) bySku.set(sku, variant);
    if (barcode) byBarcode.set(barcode, variant);
  });

  const claimedIds = new Set<string>();
  return variants.map((variant) => {
    let existing: ProductDocument['variants'][number] | undefined;

    if (variant._id) {
      const requestedId = variant._id.toString();
      existing = byId.get(requestedId);
      if (!existing) {
        throw new Error(
          `شناسه واریانت «${requestedId}» در این محصول یافت نشد یا متعلق به محصول دیگری است.`,
        );
      }
    } else {
      // Legacy clients did not submit variant ids. Keep identifier matching only
      // as a compatibility fallback; modern clients must preserve the stable id.
      const sku = normalizeVariantCode(variant.sku);
      const barcode = normalizeVariantCode(variant.barcode);
      existing =
        (sku ? bySku.get(sku) : undefined) || (barcode ? byBarcode.get(barcode) : undefined);
    }

    if (!existing?._id) return variant;

    const resolvedId = existing._id.toString();
    if (claimedIds.has(resolvedId)) {
      throw new Error(`شناسه واریانت «${resolvedId}» بیش از یک بار در درخواست ارسال شده است.`);
    }
    claimedIds.add(resolvedId);
    return { ...variant, _id: existing._id };
  });
}

function assertNoExistingVariantQuantityEdits(
  variants: Array<{ _id?: Types.ObjectId; sku?: string; inventory?: unknown }>,
  existingVariants: ProductDocument['variants'],
): void {
  const existingById = new Map(
    existingVariants.map((variant) => [variant._id.toString(), variant] as const),
  );

  for (const variant of variants) {
    if (!variant._id) continue;
    const existing = existingById.get(variant._id.toString());
    if (!existing) continue;

    const submittedQuantity = Number(
      (variant.inventory as { quantity?: unknown } | undefined)?.quantity,
    );
    const currentQuantity = Number(existing.inventory?.quantity);
    if (submittedQuantity !== currentQuantity) {
      throw new Error(
        `موجودی واریانت «${variant.sku ?? existing.sku}» از فرم محصول قابل تغییر نیست؛ ` +
          'موجودی اصلی را از صفحه مدیریت تنوع‌ها ویرایش کنید.',
      );
    }
  }
}

async function loadProductType(productTypeId: string) {
  const productType = await ProductTypeModel.findById(productTypeId).exec();
  if (!productType) {
    throw new Error('ProductType not found');
  }
  return productType;
}

function catalogueToken(input: unknown): string {
  return normalizeColorLookup(
    typeof input === 'object' && input !== null
      ? ((input as any).name ?? (input as any).rtlName ?? (input as any).key ?? '')
      : input,
  );
}

function readAttributeValue(holder: any, key: string): unknown {
  const attributes = holder?.attributeValues;
  if (Array.isArray(attributes)) {
    return attributes.find((item: any) => item?.key === key)?.value;
  }
  return attributes?.[key];
}

function writeAttributeValue(holder: any, key: string, value: unknown): void {
  const attributes = holder?.attributeValues;
  if (Array.isArray(attributes)) {
    const item = attributes.find((entry: any) => entry?.key === key);
    if (item) item.value = value;
  } else if (attributes && typeof attributes === 'object') {
    attributes[key] = value;
  }
}

function attributeHolders(payload: unknown, variant: boolean): any[] {
  if (!payload || typeof payload !== 'object') return [];
  if (!variant) return [payload];
  return Array.isArray((payload as any).variants) ? (payload as any).variants : [];
}

/**
 * Extend only already-defined catalogue attributes with values observed in an
 * imported product. This is deterministic and intentionally cannot add/remove
 * attributes or change their kind, required/variant flags, or product type.
 * The payload is canonicalized before the dynamic Zod schema runs.
 */
export function repairImportedCatalogueValues(
  attributes: AttributeDef[],
  payload: unknown,
): { attributes: AttributeDef[]; changed: boolean } {
  let changed = false;
  const repairedAttributes = (attributes ?? []).map((rawAttribute: AttributeDef) => {
    const holders = attributeHolders(payload, Boolean(rawAttribute.variant));
    const observed = holders
      .map((holder) => readAttributeValue(holder, rawAttribute.key))
      .flatMap((value) => (Array.isArray(value) ? value : [value]))
      .filter((value) => catalogueToken(value).length > 0);

    if (rawAttribute.kind === 'color') {
      // Also repairs historical duplicate keys and malformed swatches even
      // when this particular import does not introduce a new colour.
      const result = ensureColorValuesForInputs(
        { ...rawAttribute, values: rawAttribute.values ?? [] },
        observed,
      );
      changed ||= result.changed;
      const map = buildColorMap(result.attribute);
      holders.forEach((holder) => {
        const current = readAttributeValue(holder, rawAttribute.key);
        if (current === undefined || current === null) return;
        const values = Array.isArray(current) ? current : [current];
        const canonical = values.map((value) => {
          const match = map.get(catalogueToken(value));
          return match?.key ?? value;
        });
        writeAttributeValue(
          holder,
          rawAttribute.key,
          Array.isArray(current) ? Array.from(new Set(canonical)) : canonical[0],
        );
      });
      return result.attribute;
    }

    if (rawAttribute.kind !== 'enum' && rawAttribute.kind !== 'multi-enum') {
      return rawAttribute;
    }

    const enumValues = [...(rawAttribute.enumValues ?? [])];
    const byToken = new Map(enumValues.map((value) => [catalogueToken(value), value]));
    observed.forEach((value) => {
      const display =
        typeof value === 'object' && value !== null
          ? String((value as any).name ?? (value as any).label ?? (value as any).key ?? '').trim()
          : String(value).trim();
      const token = catalogueToken(display);
      if (!token || byToken.has(token)) return;
      enumValues.push(display);
      byToken.set(token, display);
      changed = true;
    });
    holders.forEach((holder) => {
      const current = readAttributeValue(holder, rawAttribute.key);
      if (current === undefined || current === null) return;
      const values = Array.isArray(current) ? current : [current];
      const canonical = values.map((value) => byToken.get(catalogueToken(value)) ?? value);
      writeAttributeValue(
        holder,
        rawAttribute.key,
        rawAttribute.kind === 'multi-enum' ? Array.from(new Set(canonical)) : canonical[0],
      );
    });
    return { ...rawAttribute, enumValues: Array.from(new Set(enumValues)) };
  });

  return { attributes: repairedAttributes, changed };
}

function prepareProductTypeForImportedValues(
  productType: any,
  payload: unknown,
): { productType: any; changed: boolean } {
  const repaired = repairImportedCatalogueValues(productType.attributes ?? [], payload);
  productType.attributes = repaired.attributes;
  if (repaired.changed) {
    productType.version = Number(productType.version ?? 1) + 1;
  }
  return { productType, changed: repaired.changed };
}

function canonicalizeVariant(
  variant: any,
  colorAttribute: (AttributeDef & { values: ColorValue[] }) | undefined,
  colorMap: Map<string, ColorValue> | undefined,
): {
  _id?: Types.ObjectId;
  sku: string;
  attributeValues: { key: string; value: unknown }[];
  price: unknown;
  sitePrices?: unknown;
  offer?: unknown;
  inventory: unknown;
  mediaIds?: Types.ObjectId[];
  barcode?: string;
  active: boolean;
  colorKey?: string;
  colorName?: string;
  colorSwatches?: string[];
  colorFamily?: string;
  minimumOrderQuantity?: number;
  maximumOrderQuantity?: number;
} {
  const attributeValues = Array.isArray(variant.attributeValues)
    ? [...variant.attributeValues]
    : [];
  let colorResult: CanonicalColorResult | null = null;

  if (colorAttribute && colorMap) {
    const index = attributeValues.findIndex((attr) => attr.key === colorAttribute.key);
    if (index >= 0) {
      colorResult = canonicalizeColorInput(
        attributeValues[index].value,
        colorAttribute,
        colorMap,
        variant.sku,
      );
      if (colorResult) {
        attributeValues[index] = {
          key: colorAttribute.key,
          value: colorResult.value,
        };
      }
    }
  }

  let weightIndex = attributeValues.findIndex((attr) => attr.key === 'weightGrams');
  let rawWeight = attributeValues[weightIndex]?.value;
  if (weightIndex < 0) {
    const legacyIndex = attributeValues.findIndex((attr) => attr.key === 'weight');
    if (legacyIndex >= 0) {
      weightIndex = legacyIndex;
      rawWeight = attributeValues[legacyIndex]?.value;
    }
  }

  if (weightIndex < 0) {
    throw new Error(`Variant ${variant.sku}: weightGrams attribute is required`);
  }

  let weightNumeric: number | undefined;
  if (typeof rawWeight === 'number' && Number.isFinite(rawWeight)) {
    weightNumeric = rawWeight;
  } else if (typeof rawWeight === 'string' && rawWeight.trim().length > 0) {
    const parsed = Number(rawWeight);
    if (Number.isFinite(parsed)) {
      weightNumeric = parsed;
    }
  }
  if (weightNumeric === undefined || weightNumeric <= 0) {
    throw new Error(`Variant ${variant.sku}: weightGrams must be a positive number`);
  }
  attributeValues[weightIndex] = {
    key: 'weightGrams',
    value: Math.max(1, Math.round(weightNumeric)),
  };

  const inventory = {
    ...variant.inventory,
    // A newly-created variant starts with an explicit ledger baseline. During
    // product updates these protected values are replaced from the current DB
    // document for existing variants by the atomic expression below.
    baseQuantity: variant.inventory.quantity,
    reservations: {
      site: 0,
      digikala: 0,
      snapp: 0,
      basalaam: 0,
    },
  };

  return {
    _id: variant._id ? toObjectId(variant._id) : undefined,
    sku: normalizeVariantCode(variant.sku) ?? '',
    attributeValues,
    price: variant.price,
    sitePrices: variant.sitePrices,
    offer: variant.offer,
    inventory,
    mediaIds: Array.isArray(variant.mediaIds)
      ? variant.mediaIds.map((id: string) => toObjectId(id))
      : undefined,
    barcode: normalizeVariantCode(variant.barcode),
    active: variant.active ?? true,
    colorKey: colorResult?.colorKey,
    colorName: colorResult?.colorName,
    colorSwatches: colorResult?.colorSwatches,
    colorFamily: colorResult?.colorFamily,
    minimumOrderQuantity: variant.minimumOrderQuantity,
    maximumOrderQuantity: variant.maximumOrderQuantity,
  };
}

/**
 * Build the aggregation expression used by structural product edits.
 *
 * Existing variant inventory is looked up from the document at the instant the
 * update executes. This is intentionally not merged in application memory: an
 * order/reservation update that lands after the initial product read would
 * otherwise be overwritten by the stale form payload.
 *
 * Quantity, baseQuantity and reservations are ledger-owned fields. The normal
 * product editor may still change inventory metadata such as trackingUnit and
 * lowStockThreshold, while stock changes go through the dedicated variant
 * inventory endpoint. A newly-created variant keeps its validated initial
 * inventory because it has no existing ledger entry yet.
 */
export function buildInventoryPreservingVariantsExpression(
  variants: Array<ReturnType<typeof canonicalizeVariant> & { _id?: Types.ObjectId }>,
  now: Date = new Date(),
): Record<string, unknown> {
  const structuralVariants = variants.map((variant) => {
    const next: Record<string, unknown> = {
      ...Object.fromEntries(Object.entries(variant).filter(([, value]) => value !== undefined)),
      _id: variant._id ?? new Types.ObjectId(),
      updatedAt: now,
    };
    if (!variant._id) {
      next.createdAt = now;
      const inventory = next.inventory as { quantity?: unknown } | undefined;
      next.inventory = {
        ...inventory,
        baseQuantity: inventory?.quantity,
        reservations: {
          site: 0,
          digikala: 0,
          snapp: 0,
          basalaam: 0,
        },
      };
    }
    return next;
  });

  return {
    $map: {
      input: { $literal: structuralVariants },
      as: 'next',
      in: {
        $let: {
          vars: {
            matches: {
              $filter: {
                input: { $ifNull: ['$variants', []] },
                as: 'current',
                cond: { $eq: ['$$current._id', '$$next._id'] },
              },
            },
          },
          in: {
            $cond: [
              { $gt: [{ $size: '$$matches' }, 0] },
              {
                $let: {
                  vars: { existing: { $arrayElemAt: ['$$matches', 0] } },
                  in: {
                    $mergeObjects: [
                      '$$next',
                      {
                        createdAt: '$$existing.createdAt',
                        // Per-site prices survive a product-form save that does not
                        // carry them. `$$next` is the merge base, so an absent key
                        // would otherwise DELETE them — and the variants page (which
                        // also edits per-site offers) is their primary editor.
                        sitePrices: {
                          $ifNull: ['$$next.sitePrices', '$$existing.sitePrices'],
                        },
                        inventory: {
                          $mergeObjects: [
                            '$$existing.inventory',
                            '$$next.inventory',
                            {
                              baseQuantity: '$$existing.inventory.baseQuantity',
                              quantity: '$$existing.inventory.quantity',
                              reservations: '$$existing.inventory.reservations',
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
              },
              '$$next',
            ],
          },
        },
      },
    },
  };
}

/**
 * Only variants with a completely empty inventory ledger may disappear from a
 * structural product update. Kept ids are compared inside MongoDB so a stock
 * or reservation change committed after the initial read still blocks removal.
 */
export function buildStockedVariantRemovalGuard(
  retainedVariantIds: Types.ObjectId[],
): Record<string, unknown> {
  const nonZero = (path: string) => ({ $ne: [{ $ifNull: [path, 0] }, 0] });

  return {
    $eq: [
      {
        $size: {
          $filter: {
            input: { $ifNull: ['$variants', []] },
            as: 'current',
            cond: {
              $and: [
                {
                  $eq: [{ $in: ['$$current._id', { $literal: retainedVariantIds }] }, false],
                },
                {
                  $or: [
                    nonZero('$$current.inventory.baseQuantity'),
                    nonZero('$$current.inventory.quantity'),
                    nonZero('$$current.inventory.reservations.site'),
                    nonZero('$$current.inventory.reservations.digikala'),
                    nonZero('$$current.inventory.reservations.snapp'),
                    nonZero('$$current.inventory.reservations.basalaam'),
                  ],
                },
              ],
            },
          },
        },
      },
      0,
    ],
  };
}

function withDefaultVariantTrackingUnits(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object' || !Array.isArray((payload as any).variants)) {
    return payload;
  }

  let changed = false;
  const variants = (payload as any).variants.map((variant: any) => {
    if (variant?.inventory?.trackingUnit) {
      return variant;
    }
    changed = true;
    return {
      ...variant,
      inventory: {
        ...variant?.inventory,
        trackingUnit: 'unit',
      },
    };
  });

  return changed ? { ...(payload as any), variants } : payload;
}

export async function createProduct(payload: unknown): Promise<ProductDocument> {
  const { productTypeId } = z.object({ productTypeId: objectIdString }).parse(payload);
  const preparedType = prepareProductTypeForImportedValues(
    await loadProductType(productTypeId),
    payload,
  );
  const productType = preparedType.productType;
  const validator = buildProductValidator(productType);
  // The product validator schema is dynamic per product type attributes.
  const parsed = validator.productSchema.parse(withDefaultVariantTrackingUnits(payload)) as any;
  // Do not persist catalogue additions from an otherwise invalid product.
  if (preparedType.changed) await productType.save();

  if (parsed.variants.some((variant: any) => variant._id !== undefined)) {
    throw new Error(
      'تعیین شناسه واریانت هنگام ایجاد محصول مجاز نیست؛ شناسه باید توسط سیستم ساخته شود.',
    );
  }

  const colorAttribute = findColorAttribute(productType.attributes);
  const colorMap = colorAttribute ? buildColorMap(colorAttribute) : undefined;

  const categories = (parsed.categories ?? []).map((id: string) => toObjectId(id));
  if (categories.length > 0) {
    const found = await CategoryModel.countDocuments({ _id: { $in: categories } });
    if (found !== categories.length) {
      throw new Error('One or more categories not found');
    }
  }

  const variants: ReturnType<typeof canonicalizeVariant>[] = parsed.variants.map((variant: any) =>
    canonicalizeVariant(variant, colorAttribute, colorMap),
  );
  assertNoDuplicateVariantIdentifiers(variants);
  await assertVariantIdentifiersAvailable(variants);

  const attrs = materializeFilterableAttributes(
    productType.attributes,
    parsed.attributeValues,
    variants,
  );
  if (colorAttribute) {
    const colorKeys = new Set<string>();
    const colorFamilies = new Set<string>();
    variants.forEach((variant) => {
      if (variant.colorKey) {
        colorKeys.add(variant.colorKey);
      }
      if (variant.colorFamily) {
        colorFamilies.add(variant.colorFamily);
      }
    });
    if (colorKeys.size > 0) {
      attrs[colorAttribute.key] = Array.from(colorKeys);
    }
    if (colorFamilies.size > 0) {
      attrs[`${colorAttribute.key}Family`] = Array.from(colorFamilies);
    }
  }
  const searchableText = computeSearchableText(
    parsed.title,
    parsed.brand,
    productType.attributes,
    parsed.attributeValues,
    variants,
  );

  const doc = await ProductModel.create({
    productTypeId: productType._id,
    typeVersion: productType.version,
    title: parsed.title,
    slug: sanitizeSlug(parsed.slug, parsed.title),
    description: parsed.description,
    brand: parsed.brand,
    seoTitle: parsed.seoTitle,
    seoDescription: parsed.seoDescription,
    videoUrl: parsed.videoUrl,
    model3d: parsed.model3d
      ? { ...parsed.model3d, mediaId: toObjectId(parsed.model3d.mediaId) }
      : undefined,
    attributeValues: parsed.attributeValues,
    variants,
    categories,
    attrs,
    searchableText,
    // A new product belongs to the site that created it plus its supersets
    // (a ghalb-dovom product also shows on saraye-hamid; a saraye-hamid one
    // stays exclusive). See siteScope for the membership rule.
    sites: (parsed as { sites?: string[] }).sites ?? defaultSitesForNewItem(),
    showInCart: parsed.showInCart ?? false,
    bundleProductIds: await resolveBundleProductIds((payload as any)?.bundleProductIds),
    status: parsed.status ?? 'draft',
  });

  syncStockInBackground(doc.variants);
  await refreshProductProjections(doc, categories);
  return doc;
}

export async function getProduct(id: string): Promise<ProductDocument | null> {
  return ProductModel.findById(id).exec();
}

export async function updateProduct(id: string, payload: unknown): Promise<ProductDocument | null> {
  const product = await ProductModel.findById(id).exec();
  if (!product) {
    return null;
  }
  const previousSlug = product.slug;
  const preparedType = prepareProductTypeForImportedValues(
    await loadProductType(product.productTypeId.toString()),
    payload,
  );
  const productType = preparedType.productType;
  const validator = buildProductValidator(productType);
  // Mirror createProduct: backfill the default trackingUnit on variants so an
  // edit that omits it (it already lives in the DB) isn't rejected by the schema.
  const parsed = validator.productSchema.parse(withDefaultVariantTrackingUnits(payload)) as any;
  // Do not persist catalogue additions from an otherwise invalid product.
  if (preparedType.changed) await productType.save();

  const colorAttribute = findColorAttribute(productType.attributes);
  const colorMap = colorAttribute ? buildColorMap(colorAttribute) : undefined;

  const categories = (parsed.categories ?? []).map((id: string) => toObjectId(id));
  if (categories.length > 0) {
    const found = await CategoryModel.countDocuments({ _id: { $in: categories } });
    if (found !== categories.length) {
      throw new Error('One or more categories not found');
    }
  }

  const canonicalVariants: ReturnType<typeof canonicalizeVariant>[] = parsed.variants.map(
    (variant: any) => canonicalizeVariant(variant, colorAttribute, colorMap),
  );
  const variants = preserveExistingVariantIds(canonicalVariants, product.variants);
  assertNoExistingVariantQuantityEdits(variants, product.variants);
  assertNoDuplicateVariantIdentifiers(variants);
  await assertVariantIdentifiersAvailable(variants, product._id);

  const attrs = materializeFilterableAttributes(
    productType.attributes,
    parsed.attributeValues,
    variants,
  );
  if (colorAttribute) {
    const colorKeys = new Set<string>();
    const colorFamilies = new Set<string>();
    variants.forEach((variant) => {
      if (variant.colorKey) {
        colorKeys.add(variant.colorKey);
      }
      if (variant.colorFamily) {
        colorFamilies.add(variant.colorFamily);
      }
    });
    if (colorKeys.size > 0) {
      attrs[colorAttribute.key] = Array.from(colorKeys);
    }
    if (colorFamilies.size > 0) {
      attrs[`${colorAttribute.key}Family`] = Array.from(colorFamilies);
    }
  }
  const searchableText = computeSearchableText(
    parsed.title,
    parsed.brand,
    productType.attributes,
    parsed.attributeValues,
    variants,
  );

  const update: Record<string, unknown> = {
    title: parsed.title,
    slug: sanitizeSlug(parsed.slug, parsed.title),
    description: parsed.description,
    brand: parsed.brand,
    seoTitle: parsed.seoTitle,
    seoDescription: parsed.seoDescription,
    videoUrl: parsed.videoUrl,
    model3d: parsed.model3d
      ? { ...parsed.model3d, mediaId: toObjectId(parsed.model3d.mediaId) }
      : null,
    attributeValues: parsed.attributeValues,
    categories,
    attrs,
    searchableText,
    showInCart: parsed.showInCart ?? product.showInCart,
    bundleProductIds: await resolveBundleProductIds(
      (payload as any)?.bundleProductIds,
      product._id,
    ),
    status: parsed.status ?? product.status,
    typeVersion: productType.version,
  };

  const now = new Date();
  const structuralSet = Object.fromEntries(
    Object.entries(update)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, { $literal: value }]),
  );

  // A pipeline is required here so the protected inventory fields come from
  // the latest database document, not from `product` (which was read before
  // validation and may already be stale due to an order/reservation update).
  const inventorySafeUpdate = [
    {
      $set: {
        ...structuralSet,
        variants: buildInventoryPreservingVariantsExpression(variants, now),
        updatedAt: { $literal: now },
      },
    },
  ];

  const retainedVariantIds = variants.flatMap((variant) => (variant._id ? [variant._id] : []));
  const retainedIds = new Set(retainedVariantIds.map(String));
  const removedVariantIds = product.variants
    .map((variant) => variant._id)
    .filter((variantId) => !retainedIds.has(String(variantId)));

  const applyStructuralUpdate = async (
    session?: ClientSession,
  ): Promise<ProductDocument | null> => {
    if (removedVariantIds.length) {
      const wmsBalance = await WmsInventoryBalanceModel.exists({
        variantId: { $in: removedVariantIds },
      })
        .session(session ?? null)
        .lean()
        .exec();
      if (wmsBalance) {
        throw new Error(
          'امکان حذف واریانت دارای سابقه موجودی WMS وجود ندارد؛ ابتدا موجودی مکانی را از مسیر ممیزی‌شده تعیین تکلیف کنید.',
        );
      }
    }

    const updated = await ProductModel.findOneAndUpdate(
      {
        _id: id,
        $expr: buildStockedVariantRemovalGuard(retainedVariantIds),
      },
      inventorySafeUpdate,
      { new: true, ...(session ? { session } : {}) },
    ).exec();
    if (!updated) {
      const stillExists = await ProductModel.exists({ _id: id })
        .session(session ?? null)
        .lean()
        .exec();
      if (stillExists) {
        throw new Error(
          'امکان حذف واریانت دارای موجودی یا رزرو فعال وجود ندارد؛ ابتدا موجودی و رزرو آن را صفر کنید.',
        );
      }
    }
    return updated;
  };

  const applyStructuralUpdateInTransaction = async (): Promise<ProductDocument | null> => {
    const session = await mongoose.startSession();
    try {
      return (
        (await session.withTransaction(async () => {
          const updated = await applyStructuralUpdate(session);
          if (updated && process.env.AI_INTEGRATION_OUTBOX_ENABLED === 'true') {
            await enqueueIntegrationEvent(
              {
                eventId: `product.updated:${updated._id.toString()}:${updated.updatedAt.toISOString()}`,
                eventType: 'product.updated',
                eventVersion: '1.0.0',
                ecosystemId: 'unified-commerce-ecosystem',
                componentId: 'padira-site',
                siteId: currentSiteKey(),
                aggregateType: 'Product',
                aggregateId: updated._id.toString(),
                correlationId: updated._id.toString(),
                occurredAt: updated.updatedAt,
                payload: {
                  slug: updated.slug,
                  status: updated.status,
                  variantCount: updated.variants.length,
                },
              },
              session,
            );
          }
          return updated;
        })) ?? null
      );
    } finally {
      await session.endSession();
    }
  };

  const updated = removedVariantIds.length
    ? await applyStructuralUpdateInTransaction()
    : await applyStructuralUpdate();
  if (updated) {
    // Structural edits deliberately do not push stock. Even a post-pipeline
    // snapshot can become stale while the network request is in flight; a slow
    // edit-triggered push could otherwise overwrite a newer order/reservation
    // push and temporarily reopen oversell. Inventory-specific paths own stock
    // synchronization and ordering.
    const categoryIds = (updated.categories ?? []).map((value) => new Types.ObjectId(value));
    await refreshProductProjections(updated, categoryIds);
    if (previousSlug !== updated.slug) {
      try {
        await Promise.all([
          revalidateTag(TAGS.PRODUCT(previousSlug)),
          revalidatePath(`/product/${previousSlug}`),
        ]);
      } catch (error) {
        logErrorLater({
          level: 'error',
          category: 'system',
          source: 'catalog.product.previous-slug-revalidate',
          error,
          metadata: { productId: String(updated._id), previousSlug },
        });
      }
    }
  }
  return updated;
}

export async function archiveProduct(id: string): Promise<ProductDocument | null> {
  const session = await mongoose.startSession();
  let updated: ProductDocument | null = null;
  try {
    updated =
      (await session.withTransaction(async () => {
        const archived = await ProductModel.findByIdAndUpdate(
          id,
          { status: 'archived' },
          { new: true, runValidators: true, session },
        ).exec();
        if (archived && process.env.AI_INTEGRATION_OUTBOX_ENABLED === 'true') {
          await enqueueIntegrationEvent(
            {
              eventId: `product.deleted:${archived._id.toString()}:${archived.updatedAt.toISOString()}`,
              eventType: 'product.deleted',
              eventVersion: '1.0.0',
              ecosystemId: 'unified-commerce-ecosystem',
              componentId: 'padira-site',
              siteId: currentSiteKey(),
              aggregateType: 'Product',
              aggregateId: archived._id.toString(),
              correlationId: archived._id.toString(),
              occurredAt: archived.updatedAt,
              payload: {
                slug: archived.slug,
                status: archived.status,
                variantCount: archived.variants.length,
                deleted: true,
              },
            },
            session,
          );
        }
        return archived;
      })) ?? null;
  } finally {
    await session.endSession();
  }
  if (updated) {
    await removeSearchDocument('product', updated._id);
    const categoryIds = (updated.categories ?? []).map((value) => new Types.ObjectId(value));
    await revalidateProductCaches(updated.slug, categoryIds);
  }
  return updated;
}

/**
 * Set the publish status of many products at once (admin bulk action). Returns
 * the number of products actually modified. Invalidates the affected caches.
 */
export async function bulkUpdateProductStatus(
  ids: string[],
  status: 'draft' | 'active' | 'archived',
): Promise<number> {
  const objectIds = ids
    .filter((id) => Types.ObjectId.isValid(id))
    .map((id) => new Types.ObjectId(id));
  if (objectIds.length === 0) return 0;

  const session = await mongoose.startSession();
  let affected: Array<{
    _id: Types.ObjectId;
    slug?: string;
    categories?: unknown[];
    status?: string;
    variants?: unknown[];
  }> = [];
  let modifiedCount = 0;
  try {
    await session.withTransaction(async () => {
      affected = await ProductModel.find(
        { _id: { $in: objectIds }, status: { $ne: status } },
        { slug: 1, categories: 1, status: 1, variants: 1 },
      )
        .session(session)
        .lean()
        .exec();
      const result = await ProductModel.updateMany(
        { _id: { $in: objectIds }, status: { $ne: status } },
        { status },
        { runValidators: true, session },
      ).exec();
      modifiedCount = result.modifiedCount ?? 0;
      if (process.env.AI_INTEGRATION_OUTBOX_ENABLED === 'true') {
        for (const product of affected) {
          const occurredAt = new Date();
          await enqueueIntegrationEvent(
            {
              eventId: `product.updated:${product._id.toString()}:${status}:${occurredAt.toISOString()}`,
              eventType: status === 'archived' ? 'product.deleted' : 'product.updated',
              eventVersion: '1.0.0',
              ecosystemId: 'unified-commerce-ecosystem',
              componentId: 'padira-site',
              siteId: currentSiteKey(),
              aggregateType: 'Product',
              aggregateId: product._id.toString(),
              correlationId: product._id.toString(),
              occurredAt,
              payload: {
                slug: product.slug,
                status,
                variantCount: product.variants?.length ?? 0,
                ...(status === 'archived' ? { deleted: true } : {}),
              },
            },
            session,
          );
        }
      }
    });
  } finally {
    await session.endSession();
  }

  await Promise.all(
    affected.map((p) => {
      const doc = p as unknown as { slug?: string; categories?: unknown[] };
      return revalidateProductCaches(
        String(doc.slug ?? ''),
        (doc.categories ?? []).map((value) => new Types.ObjectId(value as string)),
      );
    }),
  );
  return modifiedCount;
}

export interface ListProductsParams {
  productTypeId?: string;
  categoryIds?: Types.ObjectId[];
  q?: string;
  attrFilters?: Record<string, string | string[]>;
  limit?: number;
  skip?: number;
  status?: ('draft' | 'active' | 'archived')[];
}

export async function listProducts(params: ListProductsParams) {
  const { productTypeId, categoryIds, q, attrFilters = {}, limit = 20, skip = 0, status } = params;

  const query: Record<string, unknown> = {};
  if (productTypeId) {
    query.productTypeId = new mongoose.Types.ObjectId(productTypeId);
  }
  if (categoryIds && categoryIds.length > 0) {
    query.categories = { $in: categoryIds };
  }
  const searchRegex = buildFlexibleSearchRegex(q);
  if (searchRegex) {
    query.$or = [
      { title: searchRegex },
      { slug: searchRegex },
      { brand: searchRegex },
      { searchableText: searchRegex },
      { 'variants.sku': searchRegex },
      { 'variants.barcode': searchRegex },
    ];
  }
  if (status && status.length > 0) {
    query.status = { $in: status };
  }
  const andFilters: Record<string, unknown>[] = [];
  Object.entries(attrFilters).forEach(([key, value]) => {
    const valuesArray = Array.isArray(value) ? value : [value];
    if (key === 'color') {
      andFilters.push({
        $or: [
          { 'variants.colorKey': { $in: valuesArray } },
          { [`attrs.${key}`]: { $in: valuesArray } },
        ],
      });
      return;
    }
    if (key === 'colorFamily') {
      andFilters.push({
        $or: [
          { 'variants.colorFamily': { $in: valuesArray } },
          { [`attrs.${key}`]: { $in: valuesArray } },
        ],
      });
      return;
    }
    if (Array.isArray(value)) {
      query[`attrs.${key}`] = { $in: value };
    } else {
      query[`attrs.${key}`] = value;
    }
  });
  if (andFilters.length > 0) {
    query.$and = [...((query.$and as Record<string, unknown>[]) ?? []), ...andFilters];
  }

  const items = await ProductModel.find(query)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Math.min(limit, 100))
    .exec();
  const total = await ProductModel.countDocuments(query);
  return { items, total };
}
