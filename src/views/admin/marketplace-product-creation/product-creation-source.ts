import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
} from '@/lib/inventory-state';
import type { MarketplaceVariantDraft } from './product-creation-contract';
import type {
  DigikalaImportedProduct,
  DigikalaImportedVariant,
} from '@/views/admin/catalog/products/product-import-api';

export type ProductCreationSourceKind = 'local' | 'digikala' | 'json' | 'manual' | 'ai';

export type ProductSourceSelectionMeta = {
  kind: ProductCreationSourceKind;
  externalId?: string;
  imageUrls?: string[];
  warnings?: string[];
};

export type LocalProductVariant = {
  id: string;
  sku: string;
  barcode: string;
  price: number;
  stock: number;
  active: boolean;
  attributes: Array<{ id: string; value: string }>;
};

export type LocalProductSnapshot = {
  id: string;
  title: string;
  slug: string;
  productTypeId: string;
  description: string;
  brand: string;
  variants: LocalProductVariant[];
};

function text(value: unknown): string {
  return String(value ?? '').trim();
}

function numberValue(value: unknown): number {
  const normalized = text(value)
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[٬,،\s]/g, '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function displayValue(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return text(value);
  if (Array.isArray(value)) return value.map(displayValue).find(Boolean) || '';
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['title', 'name', 'label', 'value', 'displayName', 'display_name']) {
      const candidate = displayValue(record[key]);
      if (candidate) return candidate;
    }
  }
  return '';
}

function collectImageUrls(value: unknown, output = new Set<string>(), depth = 0): Set<string> {
  if (depth > 4 || value == null) return output;
  if (typeof value === 'string') {
    if (/^https?:\/\//i.test(value.trim())) output.add(value.trim());
    return output;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => collectImageUrls(item, output, depth + 1));
    return output;
  }
  if (typeof value === 'object') {
    Object.values(value as Record<string, unknown>).forEach((item) =>
      collectImageUrls(item, output, depth + 1),
    );
  }
  return output;
}

function digikalaPriceInToman(variant: DigikalaImportedVariant): number {
  const rial = numberValue(variant.sellingPriceRial ?? variant.recommendedPriceRial);
  return rial > 0 ? Math.floor(rial / 10) : 0;
}

function digikalaVariantAttributes(variant: DigikalaImportedVariant) {
  const color = displayValue(variant.color);
  const size = displayValue(variant.size);
  return {
    color,
    size,
    attributes: [
      ...(color ? [{ id: 'color', value: color }] : []),
      ...(size ? [{ id: 'size', value: size }] : []),
    ],
  };
}

export function normalizeDigikalaProductSource(input: DigikalaImportedProduct): {
  product: LocalProductSnapshot;
  variants: MarketplaceVariantDraft[];
  imageUrls: string[];
  externalId: string;
  warnings: string[];
} {
  const rawVariants = Array.isArray(input.variants) ? input.variants : [];
  const imageUrls = Array.from(collectImageUrls(input.images));
  const warnings: string[] = [];
  const externalId = text(input.productId);
  if (!externalId) warnings.push('شناسهٔ محصول دیجی‌کالا از پاسخ خوانده نشد.');
  if (!rawVariants.length) warnings.push('دیجی‌کالا هیچ واریانتی برای این محصول برنگرداند.');
  if (!imageUrls.length)
    warnings.push('تصویر محصول از دیجی‌کالا دریافت نشد؛ تصویر اصلی را دستی تکمیل کنید.');

  const variants = rawVariants.map((variant, index) => {
    const variantId = text(variant.digikalaVariantId) || `imported-${index + 1}`;
    const supplierCode = text(variant.supplierCode) || variantId;
    const { color, size, attributes } = digikalaVariantAttributes(variant);
    const variantImages = Array.from(collectImageUrls(variant.images));
    variantImages.forEach((url) => {
      if (!imageUrls.includes(url)) imageUrls.push(url);
    });
    if (!text(variant.supplierCode))
      warnings.push(`کد فروشندهٔ واریانت ${variantId} وجود نداشت؛ شناسه جایگزین شد.`);
    return {
      localVariantId: `digikala:${variantId}`,
      supplierCode,
      sku: supplierCode,
      price: String(digikalaPriceInToman(variant)),
      stock: String(Math.max(0, Math.floor(numberValue(variant.stock)))),
      active: true,
      colorId: '',
      ...(color ? { colorLabel: color } : {}),
      sizeId: '',
      ...(size ? { sizeLabel: size } : {}),
      attributes,
    } as MarketplaceVariantDraft;
  });

  return {
    externalId,
    imageUrls,
    warnings: Array.from(new Set(warnings)),
    variants,
    product: {
      id: '',
      title: text(input.titleFa),
      slug: externalId ? `digikala-${externalId}` : '',
      productTypeId: '',
      description: text(input.description || input.shortReview),
      brand: text(input.brand),
      variants: variants.map((variant) => ({
        id: String(variant.localVariantId || ''),
        sku: variant.sku,
        barcode: variant.supplierCode,
        price: numberValue(variant.price),
        stock: numberValue(variant.stock),
        active: variant.active,
        attributes: variant.attributes,
      })),
    },
  };
}

function attributesOf(value: unknown): Array<{ id: string; value: string }> {
  if (Array.isArray(value)) {
    return value
      .map((item: any) => ({ id: text(item?.key ?? item?.id), value: text(item?.value) }))
      .filter((item) => Boolean(item.id && item.value));
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([id, itemValue]) => ({ id: text(id), value: text(itemValue) }))
      .filter((item) => Boolean(item.id && item.value));
  }
  return [];
}

export function normalizeLocalProduct(value: unknown): LocalProductSnapshot {
  const product = (value && typeof value === 'object' ? value : {}) as any;
  const rawVariants = Array.isArray(product.variants) ? product.variants : [];
  return {
    id: text(product.id ?? product._id),
    title: text(product.title ?? product.name),
    slug: text(product.slug),
    productTypeId: text(product.productTypeId),
    description: text(product.description),
    brand: text(product.brand),
    variants: rawVariants.map((variant: any) => ({
      id: text(variant?._id ?? variant?.id),
      sku: text(variant?.sku),
      barcode: text(variant?.barcode),
      price: Math.max(0, Number(variant?.price?.amount ?? variant?.price) || 0),
      stock: computeSellableQuantity({
        baseQuantity: getInventoryBaseQuantity(variant?.inventory),
        reservations: getInventoryReservations(variant?.inventory),
      }),
      active: variant?.active !== false,
      attributes: attributesOf(variant?.attributeValues),
    })),
  };
}

export function buildDraftFromLocalProduct(
  product: LocalProductSnapshot,
): MarketplaceVariantDraft[] {
  return product.variants.map((variant) => {
    const color = variant.attributes.find((item) => /color|رنگ/i.test(item.id));
    const size = variant.attributes.find((item) => /size|سایز|اندازه/i.test(item.id));
    return {
      localVariantId: variant.id,
      supplierCode: variant.barcode || variant.sku,
      sku: variant.sku,
      price: String(variant.price),
      stock: String(variant.stock),
      active: variant.active,
      colorId: '',
      sizeId: '',
      attributes: variant.attributes,
      ...(color ? { colorLabel: color.value } : {}),
      ...(size ? { sizeLabel: size.value } : {}),
    } as MarketplaceVariantDraft;
  });
}
