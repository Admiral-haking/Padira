import ProductModel from '@/business/model-access/catalog/Product';
import { updateProduct } from '@/services/catalog/productService';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import { connectMongoose } from '@/lib/mongoose';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';
import { syncLinkedVariantToServices } from '@/services/sync/service-stock';
import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ product_id: string }> };

type VariantFormValue = {
  sku?: string;
  active?: boolean;
  priceModel?: 'fixed' | 'per_unit';
  priceAmount?: number;
  priceUnit?: string;
  inventoryTracking?: string;
  inventoryQuantity?: number;
  inventoryLowStock?: number;
  minimumOrderQuantity?: number;
  maximumOrderQuantity?: number;
  barcode?: string;
  offerEnabled?: boolean;
  offerAmount?: number;
  offerStartsAt?: string;
  offerEndsAt?: string;
  offerLabel?: string;
  mediaIds?: string[];
  attributeValues?: Record<string, unknown>;
};

type DgkVariantInput = {
  product_variant_id: number;
  product_id: number;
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

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^$\{}()|[\]\\]/g, '\$&');
}

function buildDgkSlugPattern(productId: string): RegExp {
  return new RegExp('^' + escapeRegex(productId) + '(?:-|$)', 'i');
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const workerCount = Math.min(items.length, Math.max(1, Math.floor(concurrency) || 1));
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (true) {
        const index = cursor++;
        if (index >= items.length) return;
        results[index] = await mapper(items[index]);
      }
    }),
  );
  return results;
}

function attributeRecordToArray(record?: Record<string, unknown>) {
  return Object.entries(record || {})
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => ({ key, value }));
}

function formVariantToPayload(variant: VariantFormValue) {
  const offerEnabled = Boolean(variant.offerEnabled);
  const offer = offerEnabled
    ? {
        amount: variant.offerAmount ?? 0,
        startsAt: variant.offerStartsAt || undefined,
        endsAt: variant.offerEndsAt || undefined,
        label: variant.offerLabel || undefined,
      }
    : undefined;

  return {
    sku: `${variant.sku || ''}`.trim(),
    attributeValues: attributeRecordToArray(variant.attributeValues),
    price: {
      model: variant.priceModel || 'fixed',
      amount: variant.priceAmount ?? 0,
      unitOfMeasure: variant.priceUnit || undefined,
    },
    inventory: {
      trackingUnit: variant.inventoryTracking || 'unit',
      quantity: variant.inventoryQuantity ?? 0,
      lowStockThreshold: variant.inventoryLowStock,
    },
    minimumOrderQuantity: variant.minimumOrderQuantity,
    maximumOrderQuantity: variant.maximumOrderQuantity,
    barcode: variant.barcode?.trim() || undefined,
    mediaIds:
      Array.isArray(variant.mediaIds) && variant.mediaIds.length ? variant.mediaIds : undefined,
    offer,
    active: variant.active ?? true,
  };
}

function existingVariantToPayload(variant: any) {
  return {
    _id: String(variant._id),
    sku: variant.sku,
    attributeValues: variant.attributeValues || [],
    price: variant.price,
    offer: variant.offer,
    inventory: variant.inventory,
    minimumOrderQuantity: variant.minimumOrderQuantity,
    maximumOrderQuantity: variant.maximumOrderQuantity,
    barcode: variant.barcode,
    mediaIds: Array.isArray(variant.mediaIds)
      ? variant.mediaIds.map((id: unknown) => `${id}`)
      : undefined,
    active: variant.active ?? true,
  };
}

export async function POST(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  await requirePermission(req, 'products:write');
  const { product_id } = await context.params;

  await connectMongoose();

  let body: {
    vendorId?: string;
    variants?: VariantFormValue[];
    dgkVariants?: DgkVariantInput[];
    productAttributes?: Record<string, unknown>;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body.vendorId) return NextResponse.json({ error: 'vendorId is needed' }, { status: 400 });
  if (!Array.isArray(body.variants) || !body.variants.length) {
    return NextResponse.json({ error: 'variants is needed' }, { status: 400 });
  }

  const dgkProductId = Number(product_id);
  if (!Number.isFinite(dgkProductId)) {
    return NextResponse.json({ error: 'Invalid product_id' }, { status: 400 });
  }

  const mappedRow = await DgkVariantModel.findOne(
    { vendorId: body.vendorId, dgkProductId, productId: { $ne: null } },
    { productId: 1 },
  ).lean();

  let product = mappedRow?.productId ? await ProductModel.findById(mappedRow.productId) : null;

  if (!product) {
    product = await ProductModel.findOne({ slug: buildDgkSlugPattern(product_id) });
  }

  if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

  const existingKeys = new Set<string>();
  for (const variant of product.variants || []) {
    if (variant.barcode) existingKeys.add(variant.barcode);
    if (variant.sku) existingKeys.add(variant.sku);
  }

  const skippedVariants: string[] = [];
  const newVariants = body.variants
    .map(formVariantToPayload)
    .filter((variant) => variant.sku)
    .filter((variant) => {
      const keys = [variant.sku, variant.barcode].filter(Boolean) as string[];
      if (keys.some((key) => existingKeys.has(key))) {
        skippedVariants.push(variant.sku || variant.barcode || 'unknown');
        return false;
      }
      keys.forEach((key) => existingKeys.add(key));
      return true;
    });

  if (!newVariants.length) {
    return NextResponse.json({
      ok: true,
      idempotent: true,
      product: { id: product._id.toString(), variantCount: product.variants.length },
      importedCount: 0,
      skippedCount: skippedVariants.length,
      skippedVariants,
    });
  }

  const payload = {
    productTypeId: product.productTypeId.toString(),
    title: product.title,
    slug: product.slug,
    description: product.description,
    brand: product.brand,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    status: product.status,
    showInCart: product.showInCart,
    attributeValues: (() => {
      const values = new Map<string, unknown>();
      for (const item of product.attributeValues || []) values.set(String(item.key), item.value);
      for (const [key, value] of Object.entries(body.productAttributes || {})) {
        if (value !== undefined && value !== null && value !== '') values.set(key, value);
      }
      return Array.from(values, ([key, value]) => ({ key, value }));
    })(),
    categories: (product.categories || []).map((id) => id.toString()),
    variants: [...(product.variants || []).map(existingVariantToPayload), ...newVariants],
  };

  const updated = await updateProduct(product._id.toString(), payload);
  if (!updated) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

  const importedVariants = updated.variants.filter((variant) =>
    newVariants.some((item) => item.sku === variant.sku || item.barcode === variant.barcode),
  );

  await Promise.all(
    importedVariants.map((variant) => {
      const dgkVariant = body.dgkVariants?.find(
        (item) =>
          item.supplier_code === variant.barcode || `${item.product_variant_id}` === variant.sku,
      );

      if (!dgkVariant) return Promise.resolve();

      return DgkVariantModel.updateOne(
        {
          vendorId: body.vendorId,
          dgkProductId: dgkVariant.product_id,
          dgkVariantId: dgkVariant.product_variant_id,
        },
        {
          $set: {
            productId: updated._id,
            variantId: variant._id,
            barcode: variant.barcode || dgkVariant.supplier_code,
            quantity: dgkVariant.marketplace_seller_stock || 0,
            displayName: dgkVariant.title || updated.title,
            imageUrl: dgkVariant.image_src || undefined,
            productUrl:
              dgkVariant.product_url ||
              (dgkVariant.product_id
                ? `https://www.digikala.com/product/dkp-${dgkVariant.product_id}`
                : undefined),
            vendorId: body.vendorId,
            price: (dgkVariant.price_sale || 0) / 10,
            referencePrice: dgkVariant.price_list
              ? Math.floor(Number(dgkVariant.price_list) / 10)
              : undefined,
            promotionPrice:
              dgkVariant.is_in_promotion && dgkVariant.promotion_price
                ? Math.floor(Number(dgkVariant.promotion_price) / 10)
                : undefined,
          },
        },
        { upsert: true },
      );
    }),
  );

  const initialSyncPayload = importedVariants
    .map((variant) => ({
      variantId: String(variant._id),
      barcode: typeof variant.barcode === 'string' ? variant.barcode.trim() : '',
      stock: computeSellableQuantity({
        baseQuantity: getInventoryBaseQuantity(variant.inventory),
        reservations: getInventoryReservations(variant.inventory),
      }),
    }))
    .filter((item) => item.variantId.length > 0);

  // Do not report a fully completed import while the first marketplace push is
  // still running. Each imported variant gets its own settlement so the UI and
  // audit trail can distinguish a successful site write from a failed or
  // pending marketplace connection.
  const initialSyncResults: Array<Record<string, unknown>> = await mapWithConcurrency(
    initialSyncPayload,
    4,
    async (item) => {
      try {
        const summary = await syncLinkedVariantToServices(item.variantId, item.barcode, {
          stock: item.stock,
        });
        return {
          ...item,
          status: summary.failed > 0 ? 'failed' : summary.attempted === 0 ? 'skipped' : 'succeeded',
          summary,
        };
      } catch (error) {
        return {
          ...item,
          status: 'failed',
          summary: {
            attempted: 1,
            succeeded: 0,
            failed: 1,
            errors: [error instanceof Error ? error.message : String(error)],
          },
        };
      }
    },
  );

  logAuditLater({
    action: 'create',
    entity: 'variant',
    entityId: importedVariants[0]?._id ? String(importedVariants[0]._id) : updated._id.toString(),
    entityLabel: `واردسازی تنوع دیجیکالا برای ${updated.title}`,
    summary: `واردسازی ${importedVariants.length} تنوع دیجیکالا به کالای سایت`,
    actor: actorFromRequestHeaders(req),
    ...requestContext(req),
    metadata: {
      vendorId: body.vendorId,
      productId: updated._id.toString(),
      productTitle: updated.title,
      productSlug: updated.slug,
      digikalaProductId: dgkProductId,
      importedCount: importedVariants.length,
      variants: importedVariants.map((variant) => ({
        variantId: String(variant._id),
        sku: variant.sku,
        barcode: variant.barcode,
        quantity: variant.inventory?.quantity,
      })),
      initialSyncResults,
    },
    severity: 'high',
  });

  const syncSummary = {
    total: initialSyncResults.length,
    succeeded: initialSyncResults.filter((item) => item.status === 'succeeded').length,
    failed: initialSyncResults.filter((item) => item.status === 'failed').length,
    skipped: initialSyncResults.filter((item) => item.status === 'skipped').length,
  };

  return NextResponse.json({
    product: {
      id: updated._id.toString(),
      variantCount: updated.variants.length,
    },
    importedCount: importedVariants.length,
    skippedCount: skippedVariants.length,
    skippedVariants,
    initialSyncResults,
    initialSyncSummary: syncSummary,
  });
}
