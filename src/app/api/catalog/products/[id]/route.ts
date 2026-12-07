import { NextRequest, NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import { getProduct, updateProduct, archiveProduct } from '@/services/catalog/productService';
import { requirePermission, HttpError } from '@/lib/auth';
import type { UserDocument } from '@/business/model-access/User';
import type { Permission } from '@/types';
import {
  actorFromUser,
  diffChanges,
  logAuditLater,
  requestContext,
} from '@/observability/audit-log';
import {
  logVariantChangeFailure,
  logVariantMutations,
} from '@/services/observability/variant-change-log';

/** Enforce a permission; on success return the actor, otherwise a clean JSON error. */
async function ensurePermission(
  req: NextRequest,
  permission: Permission,
): Promise<NextResponse | UserDocument> {
  try {
    return await requirePermission(req, permission);
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonError(err.status, err.message);
    }
    throw err;
  }
}

function productLabel(product: unknown): string {
  const p = (product ?? {}) as Record<string, unknown>;
  return String(p.title ?? p.name ?? p.slug ?? '');
}

function serializeProduct(product: unknown) {
  if (!product) {
    return null;
  }

  const jsonProduct = JSON.parse(JSON.stringify(product)) as Record<string, unknown>;
  if (typeof jsonProduct !== 'object' || jsonProduct === null) {
    return null;
  }

  const variants = Array.isArray(jsonProduct.variants) ? jsonProduct.variants : [];

  return {
    ...jsonProduct,
    id:
      typeof jsonProduct.id === 'string'
        ? jsonProduct.id
        : typeof jsonProduct._id === 'string'
          ? jsonProduct._id
          : undefined,
    productTypeId:
      typeof jsonProduct.productTypeId === 'string' ? jsonProduct.productTypeId : undefined,
    categories: Array.isArray(jsonProduct.categories)
      ? (jsonProduct.categories as unknown[]).map((value) => String(value))
      : [],
    bundleProductIds: Array.isArray(jsonProduct.bundleProductIds)
      ? (jsonProduct.bundleProductIds as unknown[]).map((value) => String(value))
      : [],
    variants: variants.map((variant) => {
      const jsonVariant = variant as Record<string, unknown>;
      return {
        ...jsonVariant,
        mediaIds: Array.isArray(jsonVariant.mediaIds)
          ? (jsonVariant.mediaIds as unknown[]).map((value) => String(value))
          : [],
      };
    }),
  };
}

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const params = await context.params;
  await connectMongoose();
  const product = await getProduct(params.id);
  if (!product) {
    return jsonError(404, 'Product not found');
  }
  const serialized = serializeProduct(product);
  return NextResponse.json({ product: serialized });
}

export async function PATCH(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const params = await context.params;
  const actor = await ensurePermission(req, 'products:write');
  if (actor instanceof NextResponse) return actor;
  await connectMongoose();
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }
  try {
    const before = serializeProduct(await getProduct(params.id));
    const product = await updateProduct(params.id, payload);
    if (!product) {
      return jsonError(404, 'Product not found');
    }
    // Diff only the fields the caller actually sent.
    const after = serializeProduct(product);
    const touchedFields =
      payload && typeof payload === 'object' ? Object.keys(payload as Record<string, unknown>) : [];
    const changes = diffChanges(
      before as Record<string, unknown>,
      after as Record<string, unknown>,
      touchedFields,
    );
    logAuditLater({
      action: 'update',
      entity: 'product',
      entityId: params.id,
      entityLabel: productLabel(after),
      summary: changes.length ? `ویرایش ${changes.length} فیلد محصول` : undefined,
      actor: actorFromUser(actor),
      changes,
      ...requestContext(req),
    });
    logVariantMutations({
      req,
      actor: actorFromUser(actor),
      beforeProduct: before,
      afterProduct: after,
      source: 'catalog.product.patch',
      metadata: {
        productId: params.id,
        touchedFields,
      },
    });
    return NextResponse.json({ product });
  } catch (err) {
    logVariantChangeFailure({
      req,
      actorId: actor?._id ? String(actor._id) : undefined,
      source: 'catalog.product.patch.failed',
      error: err,
      metadata: { productId: params.id },
    });
    const message = err instanceof Error ? err.message : 'Failed to update product';
    return jsonError(400, message);
  }
}

export async function DELETE(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const params = await context.params;
  const actor = await ensurePermission(req, 'products:write');
  if (actor instanceof NextResponse) return actor;
  await connectMongoose();
  const product = await archiveProduct(params.id);
  if (!product) {
    return jsonError(404, 'Product not found');
  }
  logAuditLater({
    action: 'delete',
    entity: 'product',
    entityId: params.id,
    entityLabel: productLabel(serializeProduct(product)),
    summary: 'بایگانی/حذف محصول',
    actor: actorFromUser(actor),
    ...requestContext(req),
  });
  return NextResponse.json({ product });
}
