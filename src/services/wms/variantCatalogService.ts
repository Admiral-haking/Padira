import type { PipelineStage } from 'mongoose';
import ProductModel from '@/models/catalog/Product';
import { connectMongoose } from '@/lib/mongoose';
import { RESOLVED_PRICE_FIELD, sitePriceExpr } from '@/services/catalog/sitePricing';

export type WmsVariantCatalogFilters = {
  q?: string;
  page?: number;
  limit?: number;
  status?: 'all' | 'active' | 'inactive' | 'draft' | 'archived';
  stock?: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';
  image?: 'all' | 'with_image' | 'missing_image';
  sort?: 'updated_desc' | 'stock_asc' | 'stock_desc' | 'price_asc' | 'price_desc';
};

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function positiveInt(value: number | undefined, fallback: number) {
  return Number.isFinite(value) && value && value > 0 ? Math.floor(value) : fallback;
}

function buildBasePipeline(filters: WmsVariantCatalogFilters): PipelineStage[] {
  const pipeline: PipelineStage[] = [
    { $match: { 'variants.0': { $exists: true } } },
    { $unwind: '$variants' },
    {
      $addFields: {
        variantId: '$variants._id',
        quantity: { $ifNull: ['$variants.inventory.quantity', 0] },
        lowStockThreshold: { $ifNull: ['$variants.inventory.lowStockThreshold', 0] },
        mediaIds: { $ifNull: ['$variants.mediaIds', []] },
        primaryMediaId: { $arrayElemAt: [{ $ifNull: ['$variants.mediaIds', []] }, 0] },
        barcodeText: { $ifNull: ['$variants.barcode', ''] },
        skuText: { $ifNull: ['$variants.sku', ''] },
      },
    },
  ];

  const q = filters.q?.trim();
  if (q) {
    const safe = escapeRegex(q);
    pipeline.push({
      $match: {
        $or: [
          { title: { $regex: safe, $options: 'i' } },
          { brand: { $regex: safe, $options: 'i' } },
          { slug: { $regex: safe, $options: 'i' } },
          { skuText: { $regex: safe, $options: 'i' } },
          { barcodeText: { $regex: safe, $options: 'i' } },
          { 'variants.colorName': { $regex: safe, $options: 'i' } },
        ],
      },
    });
  }

  if (filters.status === 'active') {
    pipeline.push({ $match: { status: 'active', 'variants.active': { $ne: false } } });
  } else if (filters.status === 'inactive') {
    pipeline.push({ $match: { 'variants.active': false } });
  } else if (filters.status === 'draft' || filters.status === 'archived') {
    pipeline.push({ $match: { status: filters.status } });
  }

  if (filters.stock === 'out_of_stock') {
    pipeline.push({ $match: { quantity: { $lte: 0 } } });
  } else if (filters.stock === 'in_stock') {
    pipeline.push({ $match: { quantity: { $gt: 0 } } });
  } else if (filters.stock === 'low_stock') {
    pipeline.push({
      $match: {
        $expr: {
          $and: [{ $gt: ['$lowStockThreshold', 0] }, { $lte: ['$quantity', '$lowStockThreshold'] }],
        },
      },
    });
  }

  if (filters.image === 'with_image') {
    pipeline.push({ $match: { 'mediaIds.0': { $exists: true } } });
  } else if (filters.image === 'missing_image') {
    pipeline.push({ $match: { 'mediaIds.0': { $exists: false } } });
  }

  pipeline.push(
    {
      $lookup: {
        from: 'media',
        localField: 'primaryMediaId',
        foreignField: '_id',
        as: 'primaryMedia',
      },
    },
    { $unwind: { path: '$primaryMedia', preserveNullAndEmptyArrays: true } },
  );

  return pipeline;
}

/**
 * Price sorting uses the price THIS storefront sells at, not the shared base, so
 * the warehouse list orders the same way its own catalogue does. The resolved value
 * is materialised by {@link resolvedPriceStage} immediately before this sort.
 */
function sortStage(sort: WmsVariantCatalogFilters['sort']): PipelineStage.Sort {
  if (sort === 'stock_asc') return { $sort: { quantity: 1, title: 1 } };
  if (sort === 'stock_desc') return { $sort: { quantity: -1, title: 1 } };
  if (sort === 'price_asc') return { $sort: { [RESOLVED_PRICE_FIELD]: 1, title: 1 } };
  if (sort === 'price_desc') return { $sort: { [RESOLVED_PRICE_FIELD]: -1, title: 1 } };
  return { $sort: { 'variants.updatedAt': -1, updatedAt: -1 } };
}

/** Only needed for the price sorts; skipped otherwise to keep the pipeline cheap. */
function resolvedPriceStage(sort: WmsVariantCatalogFilters['sort']): PipelineStage.AddFields[] {
  if (sort !== 'price_asc' && sort !== 'price_desc') return [];
  return [{ $addFields: { [RESOLVED_PRICE_FIELD]: sitePriceExpr(undefined, '$variants') } }];
}

export async function getWmsVariantCatalog(filters: WmsVariantCatalogFilters = {}) {
  await connectMongoose();

  const page = positiveInt(filters.page, 1);
  const limit = Math.min(positiveInt(filters.limit, 24), 100);
  const basePipeline = buildBasePipeline(filters);
  const projectStage: PipelineStage.Project = {
    $project: {
      _id: 0,
      productId: { $toString: '$_id' },
      variantId: { $toString: '$variantId' },
      title: '$title',
      brand: '$brand',
      slug: '$slug',
      productStatus: '$status',
      showInCart: '$showInCart',
      sku: '$variants.sku',
      barcode: '$variants.barcode',
      active: '$variants.active',
      attributeValues: '$variants.attributeValues',
      colorName: '$variants.colorName',
      colorKey: '$variants.colorKey',
      colorFamily: '$variants.colorFamily',
      colorSwatches: '$variants.colorSwatches',
      price: '$variants.price',
      offer: '$variants.offer',
      inventory: '$variants.inventory',
      minimumOrderQuantity: '$variants.minimumOrderQuantity',
      maximumOrderQuantity: '$variants.maximumOrderQuantity',
      mediaIds: {
        $map: {
          input: '$mediaIds',
          as: 'mediaId',
          in: { $toString: '$$mediaId' },
        },
      },
      image: {
        id: {
          $cond: [
            { $ifNull: ['$primaryMedia.originalId', false] },
            { $toString: '$primaryMedia.originalId' },
            {
              $cond: [
                { $ifNull: ['$primaryMediaId', false] },
                { $toString: '$primaryMediaId' },
                null,
              ],
            },
          ],
        },
        thumbId: {
          $cond: [
            { $ifNull: ['$primaryMedia.thumbId', false] },
            { $toString: '$primaryMedia.thumbId' },
            null,
          ],
        },
        originalId: {
          $cond: [
            { $ifNull: ['$primaryMedia.originalId', false] },
            { $toString: '$primaryMedia.originalId' },
            null,
          ],
        },
      },
      lowStock: {
        $and: [{ $gt: ['$lowStockThreshold', 0] }, { $lte: ['$quantity', '$lowStockThreshold'] }],
      },
      editUrl: { $concat: ['/admin/catalog/products/save?id=', { $toString: '$_id' }] },
      productUrl: { $concat: ['/product/', '$slug'] },
      createdAt: '$variants.createdAt',
      updatedAt: '$variants.updatedAt',
    },
  };

  const [result] = await ProductModel.aggregate([
    ...basePipeline,
    {
      $facet: {
        items: [
          ...resolvedPriceStage(filters.sort),
          sortStage(filters.sort),
          { $skip: (page - 1) * limit },
          { $limit: limit },
          projectStage,
        ],
        total: [{ $count: 'count' }],
        stats: [
          {
            $group: {
              _id: null,
              totalVariants: { $sum: 1 },
              totalStock: { $sum: '$quantity' },
              outOfStock: { $sum: { $cond: [{ $lte: ['$quantity', 0] }, 1, 0] } },
              lowStock: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $gt: ['$lowStockThreshold', 0] },
                        { $lte: ['$quantity', '$lowStockThreshold'] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              missingImages: {
                $sum: { $cond: [{ $gt: [{ $size: '$mediaIds' }, 0] }, 0, 1] },
              },
            },
          },
        ],
      },
    },
  ]).exec();

  return {
    items: result?.items ?? [],
    total: result?.total?.[0]?.count ?? 0,
    stats: result?.stats?.[0] ?? {
      totalVariants: 0,
      totalStock: 0,
      outOfStock: 0,
      lowStock: 0,
      missingImages: 0,
    },
    page,
    limit,
    generatedAt: new Date().toISOString(),
  };
}
