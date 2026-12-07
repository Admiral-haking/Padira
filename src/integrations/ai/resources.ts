import type { ProductSchema } from '@/models/catalog/Product';
import { currentSiteKey, siteVisibilityFilter } from '@/services/settings/siteScope';

export function encodeCursor(value: { updatedAt: Date; id: string }): string {
  return Buffer.from(
    JSON.stringify({ t: value.updatedAt.toISOString(), id: value.id }),
    'utf8',
  ).toString('base64url');
}

export function decodeCursor(raw: string | null): { updatedAt: Date; id: string } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    const date = new Date(parsed.t);
    if (!parsed.id || Number.isNaN(date.valueOf())) return null;
    return { updatedAt: date, id: String(parsed.id) };
  } catch {
    return null;
  }
}

export function serializeProduct(product: ProductSchema & { _id: { toString(): string } }) {
  const siteId = currentSiteKey();
  return {
    ecosystemId: 'unified-commerce-ecosystem',
    componentId: 'padira-site',
    siteId,
    sourceRecordId: product._id.toString(),
    resourceType: 'Product',
    schemaVersion: '1.0.0',
    title: product.title,
    slug: product.slug,
    brand: product.brand,
    status: product.status,
    sites: product.sites,
    categories: product.categories.map(String),
    variants: product.variants.map((variant) => ({
      sourceRecordId: String(variant._id),
      sku: variant.sku,
      barcode: variant.barcode,
      active: variant.active,
      attributeValues: variant.attributeValues,
      colorKey: variant.colorKey,
      colorName: variant.colorName,
      quantity: variant.inventory.quantity,
      trackingUnit: variant.inventory.trackingUnit,
      inventoryVersion: variant.inventory.inventoryVersion,
      updatedAt: variant.updatedAt.toISOString(),
      price: {
        amount:
          variant.sitePrices?.find((entry) => entry.site === siteId)?.amount ??
          variant.price.amount,
        currency: 'IRR',
        unit: variant.price.unitOfMeasure ?? variant.inventory.trackingUnit,
      },
    })),
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
    provenance: { source: 'mongodb', ownership: 'shared-catalog' },
  };
}

export { siteVisibilityFilter };
