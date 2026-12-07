import type { AttributeDef } from '@/business/model-access/catalog/ProductType';
import type { ProductStatus } from '@/business/model-access/catalog/Product';

export type AttributeRecord = Record<string, unknown>;

export type VariantDTO = {
  _id?: string;
  sku?: string;
  attributeValues?: Array<{ key: string; value: unknown }>;
  price?: { model?: 'fixed' | 'per_unit'; amount?: number; unitOfMeasure?: string };
  /** Per-storefront prices; absent entries fall back to `price.amount`. */
  sitePrices?: Array<{ site?: string; amount?: number }>;
  offer?: { amount?: number; startsAt?: string; endsAt?: string; label?: string } | null;
  inventory?: { trackingUnit?: string; quantity?: number; lowStockThreshold?: number };
  minimumOrderQuantity?: number;
  maximumOrderQuantity?: number;
  mediaIds?: string[] | null;
  barcode?: string | null;
  active?: boolean;
};

export type ProductDTO = {
  id?: string;
  _id?: string;
  productTypeId?: string;
  title?: string;
  slug?: string;
  description?: string | null;
  brand?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  videoUrl?: string | null;
  model3d?: {
    mediaId?: string | null;
    filename?: string | null;
    autoRotate?: boolean;
    initialRotation?: number;
    backgroundColor?: string;
    lightIntensity?: number;
  } | null;
  status?: ProductStatus;
  showInCart?: boolean;
  bundleProductIds?: string[];
  attributeValues?: Array<{ key: string; value: unknown }>;
  variants?: VariantDTO[];
  categories?: string[];
};

export type ProductTypeOption = {
  id: string;
  name: string;
  version?: number;
  attributes: AttributeDef[];
};

export type CategoryOption = {
  id: string;
  name: string;
  path: string;
};

export type ProductApiResponse = {
  product?: Record<string, unknown> | null;
};

export type ProductTypesApiResponse = {
  productTypes?: Array<Record<string, unknown>>;
};

export type CategoriesApiResponse = {
  categories?: Array<Record<string, unknown>>;
};
