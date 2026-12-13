import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import { createProduct, listProducts } from '@/services/catalog/productService';
import { subtreeIds } from '@/services/catalog/categoryService';
import { requirePermission } from '@/lib/auth';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import ProductTypeModel from '@/business/model-access/catalog/ProductType';
import MediaModel from '@/business/model-access/media/Media';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';
import { matchImportedLocalVariant } from '@/services/digikala/import-linkage';
import { PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED } from '@/config/padira';

export const runtime = 'nodejs';

type DgkImportVariant = {
  product_variant_id?: number | string;
  product_id?: number | string;
  supplier_code?: string;
  marketplace_seller_stock?: number;
  price_sale?: number;
  price_list?: number;
  promotion_price?: number;
  is_in_promotion?: boolean;
  image_src?: string;
  product_url?: string;
  title?: string;
};

type DgkImportPayload = {
  vendorId?: string;
  productId?: number | string;
  variants?: DgkImportVariant[];
};

export type DgkImportLinkageSummary = {
  total: number;
  linked: number;
  skipped: number;
  skippedReasons: string[];
};

function extractDgkImport(payload: unknown): DgkImportPayload | null {
  if (!payload || typeof payload !== 'object') return null;
  const dgkImport = (payload as { dgkImport?: unknown }).dgkImport;
  if (!dgkImport || typeof dgkImport !== 'object') return null;

  const data = dgkImport as DgkImportPayload;
  const vendorId = typeof data.vendorId === 'string' ? data.vendorId.trim() : '';
  const variants = Array.isArray(data.variants) ? data.variants : [];
  if (!vendorId || variants.length === 0) return null;

  return { ...data, vendorId, variants };
}

async function linkDgkImportToProduct(
  product: any,
  dgkImport: DgkImportPayload | null,
): Promise<DgkImportLinkageSummary> {
  const summary: DgkImportLinkageSummary = {
    total: dgkImport?.variants?.length ?? 0,
    linked: 0,
    skipped: 0,
    skippedReasons: [],
  };
  if (
    !dgkImport?.vendorId ||
    !Array.isArray(dgkImport.variants) ||
    dgkImport.variants.length === 0
  ) {
    return summary;
  }

  const productId = Number(dgkImport.productId);
  const localVariants = Array.isArray(product?.variants) ? product.variants : [];

  const operations = dgkImport.variants
    .map((dgkVariant) => {
      const dgkVariantId = Number(dgkVariant.product_variant_id);
      const dgkProductId = Number(dgkVariant.product_id ?? productId);
      if (!Number.isFinite(dgkVariantId) || !Number.isFinite(dgkProductId)) {
        summary.skipped += 1;
        summary.skippedReasons.push('invalid_digikala_variant_id');
        return null;
      }

      const supplierCode =
        typeof dgkVariant.supplier_code === 'string' ? dgkVariant.supplier_code.trim() : '';
      const localVariant = matchImportedLocalVariant(localVariants, {
        supplierCode,
        digikalaVariantId: dgkVariantId,
      });

      if (!localVariant?._id) {
        summary.skipped += 1;
        summary.skippedReasons.push(`unmatched_variant:${dgkVariantId}`);
        return null;
      }

      summary.linked += 1;

      return {
        updateOne: {
          // Digikala variant ids are only safe inside the seller account. A
          // product import must never overwrite another panel's cached row.
          filter: {
            vendorId: dgkImport.vendorId,
            dgkVariantId,
          },
          update: {
            $set: {
              productId: product._id,
              variantId: localVariant._id,
              barcode:
                supplierCode || localVariant.barcode || localVariant.sku || String(dgkVariantId),
              dgkProductId,
              quantity: Math.max(0, Number(dgkVariant.marketplace_seller_stock ?? 0) || 0),
              displayName: dgkVariant.title || product.title || String(dgkVariantId),
              imageUrl: dgkVariant.image_src || undefined,
              productUrl:
                dgkVariant.product_url ||
                (dgkProductId ? `https://www.digikala.com/product/dkp-${dgkProductId}` : undefined),
              vendorId: dgkImport.vendorId,
              price: Math.max(0, Number(dgkVariant.price_sale ?? 0) || 0) / 10,
              referencePrice: dgkVariant.price_list
                ? Math.floor(Number(dgkVariant.price_list) / 10)
                : undefined,
              promotionPrice:
                dgkVariant.is_in_promotion && dgkVariant.promotion_price
                  ? Math.floor(Number(dgkVariant.promotion_price) / 10)
                  : undefined,
            },
          },
          upsert: true,
        },
      };
    })
    .filter(Boolean);

  if (operations.length > 0) {
    await DgkVariantModel.bulkWrite(operations as any[], { ordered: false });
  }

  return summary;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();
  const params = req.nextUrl.searchParams;
  const productTypeId = params.get('productTypeId') ?? undefined;
  const categoryId = params.get('categoryId') ?? undefined;
  const q = params.get('q') ?? undefined;
  const limitParam = params.get('limit');
  const skipParam = params.get('skip');
  const limit = limitParam ? Number(limitParam) : undefined;
  const skip = skipParam ? Number(skipParam) : undefined;
  if ((limit !== undefined && Number.isNaN(limit)) || (skip !== undefined && Number.isNaN(skip))) {
    return jsonError(400, 'Invalid pagination parameters');
  }
  const statusParam = params
    .getAll('status')
    .filter((value) => ['draft', 'active', 'archived'].includes(value)) as (
    | 'draft'
    | 'active'
    | 'archived'
  )[];
  const status = statusParam.length > 0 ? statusParam : undefined;

  const attrFilters: Record<string, string | string[]> = {};
  params.forEach((value, key) => {
    if (key.startsWith('attr.')) {
      const attrKey = key.slice(5);
      const allValues = params.getAll(key);
      attrFilters[attrKey] = allValues.length > 1 ? allValues : value;
    }
  });

  let categoryIds: Types.ObjectId[] | undefined;
  if (categoryId) {
    if (!/^[0-9a-fA-F]{24}$/.test(categoryId)) {
      return jsonError(400, 'Invalid categoryId');
    }
    try {
      categoryIds = await subtreeIds(categoryId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to resolve category subtree';
      const status = message === 'Category not found' ? 404 : 400;
      return jsonError(status, message);
    }
  }

  const result = await listProducts({
    productTypeId,
    categoryIds,
    q,
    attrFilters,
    limit,
    skip,
    status,
  });

  const serializedProducts = result.items.map((item) => item.toObject({ depopulate: true }));

  const productTypeIds = Array.from(
    new Set(
      serializedProducts
        .map((product) => product.productTypeId?.toString())
        .filter((value): value is string => typeof value === 'string' && value.length > 0),
    ),
  );

  const productTypes = productTypeIds.length
    ? await ProductTypeModel.find({ _id: { $in: productTypeIds } }, { name: 1 })
        .lean()
        .then((rows) => rows.map((row) => ({ id: row._id.toString(), name: row.name ?? '' })))
    : [];

  const productTypeMap = new Map(productTypes.map((item) => [item.id, item.name]));

  const products = serializedProducts.map((product) => {
    const variants = Array.isArray(product.variants) ? product.variants : [];
    let minPrice: number | undefined;
    let maxPrice: number | undefined;
    let inventoryTotal = 0;
    let activeInStockVariantCount = 0;
    let inactiveOrOutOfStockVariantCount = 0;

    variants.forEach((variant) => {
      const priceAmount = Number((variant?.price as { amount?: unknown })?.amount ?? Number.NaN);
      if (!Number.isNaN(priceAmount)) {
        if (minPrice === undefined || priceAmount < minPrice) {
          minPrice = priceAmount;
        }
        if (maxPrice === undefined || priceAmount > maxPrice) {
          maxPrice = priceAmount;
        }
      }

      const safeQuantity = computeSellableQuantity({
        baseQuantity: getInventoryBaseQuantity(variant?.inventory),
        reservations: getInventoryReservations(variant?.inventory),
      });
      inventoryTotal += safeQuantity;

      if (variant?.active !== false && safeQuantity > 0) {
        activeInStockVariantCount += 1;
      } else {
        inactiveOrOutOfStockVariantCount += 1;
      }
    });

    const createdAtValue = product.createdAt;
    const updatedAtValue = product.updatedAt;

    const createdAt = createdAtValue instanceof Date ? createdAtValue.toISOString() : undefined;
    const updatedAt = updatedAtValue instanceof Date ? updatedAtValue.toISOString() : undefined;

    const productTypeIdValue = product.productTypeId?.toString() ?? '';

    const images: string[] = [];

    let i = 0;
    for (const element of product.variants) {
      if (i > 4) break;
      if (element.mediaIds?.[0]) {
        images.push(`/api/media/${element.mediaIds?.[0]}.png?type=`);
        i++;
      }
    }

    return {
      id: product._id?.toString() ?? '',
      title: product.title ?? '',
      slug: product.slug ?? '',
      status: product.status ?? 'draft',
      productTypeId: productTypeIdValue,
      productTypeName: productTypeMap.get(productTypeIdValue) ?? '-',
      variantCount: variants.length,
      activeInStockVariantCount,
      inactiveOrOutOfStockVariantCount,
      minPrice,
      maxPrice,
      inventoryTotal,
      createdAt,
      updatedAt,
      images,
    };
  });

  return NextResponse.json({ products, total: result.total });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();
  const actor = await requirePermission(req, 'products:write');
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }

  try {
    const dgkImport = PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED ? null : extractDgkImport(payload);
    const product = await createProduct(payload);
    const dgkImportLinkage = await linkDgkImportToProduct(product, dgkImport);
    const created = product as unknown as Record<string, unknown>;
    logAuditLater({
      action: 'create',
      entity: 'product',
      entityId: created?.id ? String(created.id) : created?._id ? String(created._id) : undefined,
      entityLabel: String(created?.title ?? created?.name ?? ''),
      summary: 'ایجاد محصول جدید',
      actor: actorFromUser(actor),
      ...requestContext(req),
    });
    return NextResponse.json({ product, dgkImportLinkage }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create product';
    return jsonError(400, message);
  }
}
