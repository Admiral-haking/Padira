import type { PipelineStage } from 'mongoose';

import ProductModel from '@/business/model-access/catalog/Product';
import ProductTypeModel from '@/business/model-access/catalog/ProductType';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import BslVariantModel from '@/business/model-access/basalaam/variants';
import SnapVariantModel from '@/business/model-access/snapp/variants';
import { connectMongoose } from '@/lib/mongoose';
import {
  RESOLVED_OFFER_FIELD,
  RESOLVED_PRICE_FIELD,
  siteOfferExpr,
  sitePriceExpr,
} from '@/services/catalog/sitePricing';
import { barcodeLookupCandidates } from '@/utils/barcode-input';
import { displayColorName } from '@/services/catalog/product-color';

export type LabelSellerCode = {
  service: 'digikala' | 'snapp' | 'basalaam';
  /** The code the marketplace matches stock against — its "کد فروشندگی". */
  code?: string;
  /** The marketplace's own variant id (DKPC on Digikala). */
  serviceVariantId?: string;
  serviceProductId?: string;
};

export type LabelVariantRow = {
  productId: string;
  variantId: string;
  title: string;
  brand?: string;
  slug: string;
  sku: string;
  barcode?: string;
  active: boolean;
  productStatus: string;
  colorName?: string;
  colorKey?: string;
  /** Human-readable variant traits (سایز، رنگ، …) already flattened for the label. */
  attributes: { key: string; label: string; value: string }[];
  price: number;
  finalPrice: number;
  quantity: number;
  imageId?: string | null;
  sellerCodes: LabelSellerCode[];
  updatedAt?: string;
};

export type LabelSearchFilters = {
  q?: string;
  page?: number;
  limit?: number;
  status?: 'all' | 'active' | 'inactive';
  stock?: 'all' | 'in_stock' | 'out_of_stock';
  /** Only variants that already carry a printable barcode. */
  hasBarcode?: boolean;
};

const MAX_LIMIT = 200;

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function positiveInt(value: number | undefined, fallback: number) {
  return Number.isFinite(value) && value && value > 0 ? Math.floor(value) : fallback;
}

/**
 * The three marketplace variant collections are joined by site `variantId`, the
 * one key all of them share. Collection names are read off the models rather
 * than hardcoded so a rename can't silently turn every seller code blank.
 */
function sellerCodeStages(): PipelineStage.Lookup[] {
  const sources = [
    {
      model: DgkVariantModel,
      as: 'dgk',
      variantIdField: '$dgkVariantId',
      productIdField: '$dgkProductId',
    },
    { model: SnapVariantModel, as: 'snp', variantIdField: null, productIdField: '$snpProductId' },
    {
      model: BslVariantModel,
      as: 'bsl',
      variantIdField: '$bslVariantId',
      productIdField: '$bslProductId',
    },
  ] as const;

  return sources.map(({ model, as, variantIdField, productIdField }) => ({
    $lookup: {
      from: model.collection.name,
      let: { vid: '$variantId' },
      pipeline: [
        { $match: { $expr: { $eq: ['$variantId', '$$vid'] } } },
        { $limit: 1 },
        {
          $project: {
            _id: 0,
            code: { $ifNull: ['$barcode', { $ifNull: ['$sku', ''] }] },
            serviceVariantId: variantIdField ? { $toString: variantIdField } : '',
            serviceProductId: { $toString: productIdField },
          },
        },
      ],
      as,
    },
  }));
}

function projectStage(): PipelineStage.Project {
  const marketplace = (as: string, service: string) => ({
    service,
    code: { $ifNull: [{ $arrayElemAt: [`$${as}.code`, 0] }, ''] },
    serviceVariantId: { $ifNull: [{ $arrayElemAt: [`$${as}.serviceVariantId`, 0] }, ''] },
    serviceProductId: { $ifNull: [{ $arrayElemAt: [`$${as}.serviceProductId`, 0] }, ''] },
    present: { $gt: [{ $size: `$${as}` }, 0] },
  });

  return {
    $project: {
      _id: 0,
      productId: { $toString: '$_id' },
      variantId: { $toString: '$variantId' },
      title: 1,
      brand: 1,
      slug: 1,
      productStatus: '$status',
      sku: { $ifNull: ['$variants.sku', ''] },
      barcode: { $ifNull: ['$variants.barcode', ''] },
      active: { $ne: ['$variants.active', false] },
      colorName: '$variants.colorName',
      colorKey: '$variants.colorKey',
      attributeValues: { $ifNull: ['$variants.attributeValues', []] },
      attributeDefs: { $ifNull: [{ $arrayElemAt: ['$productType.attributes', 0] }, []] },
      price: { $ifNull: [`$${RESOLVED_PRICE_FIELD}`, 0] },
      offerAmount: { $ifNull: [`$${RESOLVED_OFFER_FIELD}`, 0] },
      quantity: '$quantity',
      imageId: {
        $cond: [{ $ifNull: ['$primaryMediaId', false] }, { $toString: '$primaryMediaId' }, null],
      },
      updatedAt: '$variants.updatedAt',
      markets: [
        marketplace('dgk', 'digikala'),
        marketplace('snp', 'snapp'),
        marketplace('bsl', 'basalaam'),
      ],
    },
  };
}

type RawRow = Omit<LabelVariantRow, 'attributes' | 'sellerCodes' | 'finalPrice' | 'updatedAt'> & {
  attributeValues?: { key: string; value: unknown }[];
  attributeDefs?: { key: string; label?: string }[];
  offerAmount?: number;
  updatedAt?: Date | string;
  markets?: (LabelSellerCode & { present?: boolean })[];
};

const HIDDEN_ATTRIBUTE_KEYS = new Set(['weightGrams', 'weight_grams', 'image', 'images']);

function attributeText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return String(record.name ?? record.title ?? record.label ?? record.value ?? record.key ?? '');
  }
  return String(value);
}

function toRow(raw: RawRow): LabelVariantRow {
  const labels = new Map(
    (raw.attributeDefs ?? [])
      .filter((entry) => entry?.key)
      .map((entry) => [entry.key, entry.label?.trim() || entry.key]),
  );
  const attributes = (raw.attributeValues ?? [])
    .filter((entry) => entry?.key && !HIDDEN_ATTRIBUTE_KEYS.has(entry.key))
    .map((entry) => ({
      key: entry.key,
      label: labels.get(entry.key) ?? entry.key,
      value: attributeText(entry.value),
    }))
    .filter((entry) => entry.value);

  return {
    productId: raw.productId,
    variantId: raw.variantId,
    title: raw.title,
    brand: raw.brand || undefined,
    slug: raw.slug,
    sku: raw.sku,
    barcode: raw.barcode || undefined,
    active: raw.active,
    productStatus: raw.productStatus,
    colorName: displayColorName(raw.colorName, raw.colorKey) || raw.colorName || undefined,
    colorKey: raw.colorKey || undefined,
    attributes,
    price: Number(raw.price) || 0,
    finalPrice: Math.max(0, (Number(raw.price) || 0) - (Number(raw.offerAmount) || 0)),
    quantity: Number(raw.quantity) || 0,
    imageId: raw.imageId ?? null,
    sellerCodes: (raw.markets ?? [])
      .filter((market) => market.present)
      .map(({ service, code, serviceVariantId, serviceProductId }) => ({
        service,
        code: code || undefined,
        serviceVariantId: serviceVariantId || undefined,
        serviceProductId: serviceProductId || undefined,
      })),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt).toISOString() : undefined,
  };
}

function buildMatchPipeline(filters: LabelSearchFilters): PipelineStage[] {
  const pipeline: PipelineStage[] = [{ $match: { 'variants.0': { $exists: true } } }];

  pipeline.push(
    { $unwind: '$variants' },
    {
      $addFields: {
        variantId: '$variants._id',
        quantity: { $ifNull: ['$variants.inventory.quantity', 0] },
        primaryMediaId: { $arrayElemAt: [{ $ifNull: ['$variants.mediaIds', []] }, 0] },
        skuText: { $ifNull: ['$variants.sku', ''] },
        barcodeText: { $ifNull: ['$variants.barcode', ''] },
      },
    },
  );

  const q = filters.q?.trim();
  if (q) {
    const safe = escapeRegex(q);
    const barcodeCandidates = barcodeLookupCandidates(q);
    pipeline.push({
      $match: {
        $or: [
          { title: { $regex: safe, $options: 'i' } },
          { brand: { $regex: safe, $options: 'i' } },
          { slug: { $regex: safe, $options: 'i' } },
          { skuText: { $regex: safe, $options: 'i' } },
          { barcodeText: { $regex: safe, $options: 'i' } },
          ...(barcodeCandidates.length ? [{ barcodeText: { $in: barcodeCandidates } }] : []),
          { 'variants.colorName': { $regex: safe, $options: 'i' } },
        ],
      },
    });
  }

  if (filters.status === 'active') {
    pipeline.push({ $match: { status: 'active', 'variants.active': { $ne: false } } });
  } else if (filters.status === 'inactive') {
    pipeline.push({
      $match: { $or: [{ status: { $ne: 'active' } }, { 'variants.active': false }] },
    });
  }

  if (filters.stock === 'in_stock') pipeline.push({ $match: { quantity: { $gt: 0 } } });
  else if (filters.stock === 'out_of_stock') pipeline.push({ $match: { quantity: { $lte: 0 } } });

  if (filters.hasBarcode) pipeline.push({ $match: { barcodeText: { $nin: ['', null] } } });

  return pipeline;
}

const priceStages: PipelineStage.AddFields[] = [
  {
    $addFields: {
      [RESOLVED_PRICE_FIELD]: sitePriceExpr(undefined, '$variants'),
      resolvedSiteOffer: siteOfferExpr(undefined, '$variants'),
    },
  },
];

/**
 * The selector is product-first: after finding the products that contain a
 * matching variant, fetch every relevant variant of those products. A flat
 * variant pagination used to split one product's colours/sizes between pages,
 * so the accordion could never truthfully show its full list.
 */
function selectedProductItemStages(
  page: number,
  limit: number,
  filters: LabelSearchFilters,
): PipelineStage.FacetPipelineStage[] {
  const returnedVariantFilters: PipelineStage.FacetPipelineStage[] = [];
  // The explicit filter must stay exact. Text search itself intentionally
  // expands the selected product to all of its variants for the accordion.
  if (filters.hasBarcode) {
    returnedVariantFilters.push({ $match: { 'variants.barcode': { $nin: ['', null] } } });
  }
  if (filters.status === 'active') {
    returnedVariantFilters.push({
      $match: { status: 'active', 'variants.active': { $ne: false } },
    });
  } else if (filters.status === 'inactive') {
    returnedVariantFilters.push({
      $match: { $or: [{ status: { $ne: 'active' } }, { 'variants.active': false }] },
    });
  }
  if (filters.stock === 'in_stock') {
    returnedVariantFilters.push({ $match: { 'variants.inventory.quantity': { $gt: 0 } } });
  } else if (filters.stock === 'out_of_stock') {
    returnedVariantFilters.push({ $match: { 'variants.inventory.quantity': { $lte: 0 } } });
  }

  return [
    { $group: { _id: '$_id', latestVariantAt: { $max: '$variants.updatedAt' } } },
    { $sort: { latestVariantAt: -1, _id: -1 } },
    { $skip: (page - 1) * limit },
    { $limit: limit },
    {
      $lookup: {
        from: ProductModel.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: '$product' },
    {
      $replaceRoot: {
        newRoot: { $mergeObjects: ['$product', { _labelProductSort: '$latestVariantAt' }] },
      },
    },
    { $unwind: '$variants' },
    ...returnedVariantFilters,
    {
      $addFields: {
        variantId: '$variants._id',
        quantity: { $ifNull: ['$variants.inventory.quantity', 0] },
        primaryMediaId: { $arrayElemAt: [{ $ifNull: ['$variants.mediaIds', []] }, 0] },
      },
    },
    { $sort: { _labelProductSort: -1, 'variants.updatedAt': -1, variantId: -1 } },
    ...priceStages,
    {
      $lookup: {
        from: ProductTypeModel.collection.name,
        localField: 'productTypeId',
        foreignField: '_id',
        as: 'productType',
      },
    },
    ...sellerCodeStages(),
    projectStage(),
  ];
}

/** Paginated variant search powering the label picker. */
export async function searchLabelVariants(filters: LabelSearchFilters = {}) {
  await connectMongoose();

  const page = positiveInt(filters.page, 1);
  const limit = Math.min(positiveInt(filters.limit, 30), MAX_LIMIT);

  const [result] = await ProductModel.aggregate([
    ...buildMatchPipeline(filters),
    {
      $facet: {
        items: selectedProductItemStages(page, limit, filters),
        // Pagination is by product so clicking a product always reveals its
        // complete set of variants. Keep the number of matched variants too for
        // an accurate badge in the UI.
        total: [{ $group: { _id: '$_id' } }, { $count: 'count' }],
        variantTotal: [{ $count: 'count' }],
      },
    },
  ]).exec();

  return {
    items: ((result?.items ?? []) as RawRow[]).map(toRow),
    total: (result?.total?.[0]?.count as number) ?? 0,
    variantTotal: (result?.variantTotal?.[0]?.count as number) ?? 0,
    page,
    limit,
  };
}

/**
 * Exact lookup for the scanner station: a scanned code can be the site barcode,
 * the SKU, or any marketplace seller code, and the operator should not have to
 * know which one the gun just read.
 */
export async function lookupLabelVariant(code: string): Promise<LabelVariantRow | null> {
  await connectMongoose();

  const trimmed = code.trim();
  if (!trimmed) return null;
  const codeCandidates = barcodeLookupCandidates(trimmed);

  // A numeric retail barcode can look exactly like a marketplace id. Resolve
  // the catalogue's own barcode/SKU first; combining them with marketplace ids
  // in one `$or` made `$limit: 1` return an arbitrary, occasionally wrong row.
  const barcodeRow = await lookupLabelVariantByMatch({
    'variants.barcode': { $in: codeCandidates },
  });
  if (barcodeRow) return barcodeRow;

  const skuRow = await lookupLabelVariantByMatch({
    'variants.sku': { $in: codeCandidates },
  });
  if (skuRow) return skuRow;

  const variantIds = await resolveVariantIdsFromMarketplaces(trimmed);
  if (!variantIds.length) return null;
  return lookupLabelVariantByMatch({ 'variants._id': { $in: variantIds } });
}

/** Resolve one already-prioritised variant query into the label row shape. */
async function lookupLabelVariantByMatch(
  match: Record<string, unknown>,
): Promise<LabelVariantRow | null> {
  const [row] = await ProductModel.aggregate([
    { $match: match },
    { $unwind: '$variants' },
    {
      $addFields: {
        variantId: '$variants._id',
        quantity: { $ifNull: ['$variants.inventory.quantity', 0] },
        primaryMediaId: { $arrayElemAt: [{ $ifNull: ['$variants.mediaIds', []] }, 0] },
      },
    },
    { $match: match },
    { $limit: 1 },
    ...priceStages,
    {
      $lookup: {
        from: ProductTypeModel.collection.name,
        localField: 'productTypeId',
        foreignField: '_id',
        as: 'productType',
      },
    },
    ...sellerCodeStages(),
    projectStage(),
  ]).exec();

  return row ? toRow(row as RawRow) : null;
}

/** Site variant ids reachable from a marketplace seller code or marketplace id. */
async function resolveVariantIdsFromMarketplaces(code: string) {
  const numeric = Number(code);
  const asNumber = Number.isFinite(numeric) && code !== '' ? numeric : undefined;
  const codeCandidates = barcodeLookupCandidates(code);

  // A seller barcode is more specific than a numeric product/variant id. Keep
  // the same precedence rule as site barcodes so `00123` never becomes DKPC
  // 123 merely because both happen to exist.
  const [directDgk, directSnp, directBsl] = await Promise.all([
    DgkVariantModel.find({ barcode: { $in: codeCandidates } }, { variantId: 1 }).lean(),
    SnapVariantModel.find({ barcode: { $in: codeCandidates } }, { variantId: 1 }).lean(),
    BslVariantModel.find(
      { $or: [{ barcode: { $in: codeCandidates } }, { sku: { $in: codeCandidates } }] },
      { variantId: 1 },
    ).lean(),
  ]);
  const directIds = [...directDgk, ...directSnp, ...directBsl]
    .map((doc) => (doc as { variantId?: unknown }).variantId)
    .filter(Boolean) as never[];
  if (directIds.length || asNumber === undefined) return directIds;

  const [dgk, snp, bsl] = await Promise.all([
    DgkVariantModel.find(
      {
        $or: [{ dgkVariantId: asNumber }, { dgkProductId: asNumber }],
      },
      { variantId: 1 },
    ).lean(),
    SnapVariantModel.find(
      {
        snpProductId: asNumber,
      },
      { variantId: 1 },
    ).lean(),
    BslVariantModel.find(
      {
        $or: [{ bslVariantId: asNumber }, { bslProductId: asNumber }],
      },
      { variantId: 1 },
    ).lean(),
  ]);

  return [...dgk, ...snp, ...bsl]
    .map((doc) => (doc as { variantId?: unknown }).variantId)
    .filter(Boolean) as never[];
}
