import type { NextRequest } from 'next/server';

import {
  diffChanges,
  logAuditLater,
  requestContext,
  type AuditActor,
} from '@/observability/audit-log';
import { logErrorLater } from '@/observability/error-log';

type ProductLike = {
  _id?: unknown;
  title?: unknown;
  slug?: unknown;
  variants?: unknown[];
};

type VariantSnapshot = {
  id?: string;
  sku?: string;
  barcode?: string;
  active?: boolean;
  baseQuantity?: number;
  quantity?: number;
  reservationSite?: number;
  reservationDigikala?: number;
  reservationSnapp?: number;
  reservationBasalaam?: number;
  lowStockThreshold?: number;
  trackingUnit?: string;
  priceAmount?: number;
  priceModel?: string;
  priceUnit?: string;
  /** Per-storefront prices, flattened to `site:amount[@offer]` for readable diffs. */
  sitePrices?: string[];
  offerAmount?: number;
  offerStartsAt?: string;
  offerEndsAt?: string;
  offerLabel?: string;
  minimumOrderQuantity?: number;
  maximumOrderQuantity?: number;
  mediaIds?: string[];
  attributeValues?: unknown[];
};

type VariantMutation = {
  action: 'create' | 'update' | 'delete';
  variantId?: string;
  before?: VariantSnapshot;
  after?: VariantSnapshot;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function normalizeDate(value: unknown): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function snapshotVariant(value: unknown): VariantSnapshot | null {
  const variant = asRecord(value);
  const id = variant._id ? String(variant._id) : variant.id ? String(variant.id) : undefined;
  if (!id) return null;
  const inventory = asRecord(variant.inventory);
  const reservations = asRecord(inventory.reservations);
  const price = asRecord(variant.price);
  const offer = asRecord(variant.offer);
  return {
    id,
    sku: typeof variant.sku === 'string' ? variant.sku : undefined,
    barcode: typeof variant.barcode === 'string' ? variant.barcode : undefined,
    active: typeof variant.active === 'boolean' ? variant.active : undefined,
    baseQuantity: Number.isFinite(Number(inventory.baseQuantity))
      ? Number(inventory.baseQuantity)
      : undefined,
    quantity: Number.isFinite(Number(inventory.quantity)) ? Number(inventory.quantity) : undefined,
    reservationSite: Number.isFinite(Number(reservations.site))
      ? Number(reservations.site)
      : undefined,
    reservationDigikala: Number.isFinite(Number(reservations.digikala))
      ? Number(reservations.digikala)
      : undefined,
    reservationSnapp: Number.isFinite(Number(reservations.snapp))
      ? Number(reservations.snapp)
      : undefined,
    reservationBasalaam: Number.isFinite(Number(reservations.basalaam))
      ? Number(reservations.basalaam)
      : undefined,
    lowStockThreshold: Number.isFinite(Number(inventory.lowStockThreshold))
      ? Number(inventory.lowStockThreshold)
      : undefined,
    trackingUnit: typeof inventory.trackingUnit === 'string' ? inventory.trackingUnit : undefined,
    priceAmount: Number.isFinite(Number(price.amount)) ? Number(price.amount) : undefined,
    priceModel: typeof price.model === 'string' ? price.model : undefined,
    priceUnit: typeof price.unitOfMeasure === 'string' ? price.unitOfMeasure : undefined,
    // Sorted so an unchanged set never registers as a diff just from array order.
    sitePrices: asArray(variant.sitePrices)
      .map((item) => {
        const entry = asRecord(item);
        const entryOffer = asRecord(entry.offer);
        const offerAmount = Number(entryOffer.amount);
        return `${String(entry.site ?? '')}:${Number(entry.amount) || 0}${
          Number.isFinite(offerAmount) && offerAmount > 0 ? `@${offerAmount}` : ''
        }`;
      })
      .sort(),
    offerAmount: Number.isFinite(Number(offer.amount)) ? Number(offer.amount) : undefined,
    offerStartsAt: normalizeDate(offer.startsAt),
    offerEndsAt: normalizeDate(offer.endsAt),
    offerLabel: typeof offer.label === 'string' ? offer.label : undefined,
    minimumOrderQuantity: Number.isFinite(Number(variant.minimumOrderQuantity))
      ? Number(variant.minimumOrderQuantity)
      : undefined,
    maximumOrderQuantity: Number.isFinite(Number(variant.maximumOrderQuantity))
      ? Number(variant.maximumOrderQuantity)
      : undefined,
    mediaIds: asArray(variant.mediaIds).map((item) => String(item)),
    attributeValues: asArray(variant.attributeValues),
  };
}

function snapshotProduct(product: unknown) {
  const record = asRecord(product) as ProductLike;
  const variants = asArray(record.variants)
    .map(snapshotVariant)
    .filter((item): item is VariantSnapshot => Boolean(item));
  return {
    productId: record._id ? String(record._id) : undefined,
    productTitle: typeof record.title === 'string' ? record.title : undefined,
    productSlug: typeof record.slug === 'string' ? record.slug : undefined,
    variants,
  };
}

function indexById(items: VariantSnapshot[]) {
  return new Map(items.map((item) => [String(item.id), item]));
}

export function collectVariantMutations(
  beforeProduct: unknown,
  afterProduct: unknown,
): VariantMutation[] {
  const before = snapshotProduct(beforeProduct);
  const after = snapshotProduct(afterProduct);
  const beforeMap = indexById(before.variants);
  const afterMap = indexById(after.variants);
  const ids = new Set([...beforeMap.keys(), ...afterMap.keys()]);
  const mutations: VariantMutation[] = [];

  ids.forEach((id) => {
    const prev = beforeMap.get(id);
    const next = afterMap.get(id);
    if (!prev && next) {
      mutations.push({ action: 'create', variantId: id, after: next });
      return;
    }
    if (prev && !next) {
      mutations.push({ action: 'delete', variantId: id, before: prev });
      return;
    }
    if (prev && next) {
      const changes = diffChanges(prev as Record<string, unknown>, next as Record<string, unknown>);
      if (changes.length > 0) {
        mutations.push({ action: 'update', variantId: id, before: prev, after: next });
      }
    }
  });

  return mutations;
}

function buildVariantLabel(
  mutation: VariantMutation,
  productTitle: string | undefined,
  fallbackId: string | undefined,
) {
  return (
    mutation.after?.sku ||
    mutation.after?.barcode ||
    mutation.before?.sku ||
    mutation.before?.barcode ||
    productTitle ||
    fallbackId
  );
}

function variantSummary(action: VariantMutation['action']) {
  if (action === 'create') return 'ایجاد تنوع محصول';
  if (action === 'delete') return 'حذف تنوع محصول';
  return 'ویرایش تنوع محصول';
}

function productSummary(action: VariantMutation['action']) {
  if (action === 'create') return 'افزودن تنوع به کالا';
  if (action === 'delete') return 'حذف تنوع از کالا';
  return 'تغییر تنوع در کالا';
}

export function logVariantMutations(params: {
  req: NextRequest;
  actor: AuditActor;
  beforeProduct: unknown;
  afterProduct: unknown;
  source: string;
  metadata?: Record<string, unknown>;
}): VariantMutation[] {
  const before = snapshotProduct(params.beforeProduct);
  const after = snapshotProduct(params.afterProduct);
  const productId = after.productId ?? before.productId;
  const productTitle = after.productTitle ?? before.productTitle;
  const productSlug = after.productSlug ?? before.productSlug;
  const context = requestContext(params.req);
  const mutations = collectVariantMutations(params.beforeProduct, params.afterProduct);

  for (const mutation of mutations) {
    const variantId = mutation.variantId;
    const label = buildVariantLabel(mutation, productTitle, variantId);
    const changes = diffChanges(
      (mutation.before ?? null) as Record<string, unknown> | null,
      (mutation.after ?? null) as Record<string, unknown> | null,
    );
    const baseMetadata = {
      productId,
      productTitle,
      productSlug,
      variantId,
      variantSku: mutation.after?.sku ?? mutation.before?.sku,
      variantBarcode: mutation.after?.barcode ?? mutation.before?.barcode,
      before: mutation.before,
      after: mutation.after,
      source: params.source,
      ...params.metadata,
    };

    logAuditLater({
      action: mutation.action,
      entity: 'variant',
      entityId: variantId,
      entityLabel: label,
      summary: variantSummary(mutation.action),
      actor: params.actor,
      changes,
      severity: 'high',
      metadata: baseMetadata,
      ...context,
    });

    if (productId) {
      logAuditLater({
        action: 'update',
        entity: 'product',
        entityId: productId,
        entityLabel: productTitle ?? productSlug ?? productId,
        summary: productSummary(mutation.action),
        actor: params.actor,
        changes: changes.map((change) => ({
          field: `variants.${mutation.after?.sku ?? mutation.before?.sku ?? variantId}.${change.field}`,
          before: change.before,
          after: change.after,
        })),
        severity: 'high',
        metadata: baseMetadata,
        ...context,
      });
    }

    logErrorLater({
      level: 'info',
      category: 'inventory',
      source: params.source,
      message: `variant_${mutation.action}`,
      route: context.route,
      method: context.method,
      userId: params.actor.id,
      metadata: baseMetadata,
    });
  }

  return mutations;
}

export function logVariantChangeFailure(params: {
  req: NextRequest;
  actorId?: string;
  source: string;
  error: unknown;
  metadata?: Record<string, unknown>;
}) {
  const context = requestContext(params.req);
  logErrorLater({
    level: 'error',
    category: 'inventory',
    source: params.source,
    error: params.error,
    route: context.route,
    method: context.method,
    userId: params.actorId,
    metadata: params.metadata,
  });
}
