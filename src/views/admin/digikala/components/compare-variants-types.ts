export type DgkVariantRow = {
  id: number;
  image_src: string;
  product_id: number;
  product_variant_id: number;
  supplier_code: string;
  site_supplier_code?: string;
  title: string;
  active: boolean;
  price_sale: number;
  marketplace_seller_stock: number;
  left_consumer: number;
  exists: boolean;
  sku_config?: { color?: unknown; size?: unknown };
  theme_values?: unknown[];
};

export type IPrefix = {
  name: string;
  prefix: string;
  last: number;
};

export type CompareResponse = {
  product: {
    id: string;
    title: string;
    slug: string;
    productTypeId: string;
    variantCount: number;
  } | null;
  variants: DgkVariantRow[];
  missingCount: number;
};

export type VariantFormValue = {
  sku: string;
  active: boolean;
  priceModel: 'fixed' | 'per_unit';
  priceAmount?: number;
  priceUnit?: string;
  inventoryTracking: string;
  inventoryQuantity?: number;
  inventoryLowStock?: number;
  minimumOrderQuantity?: number;
  maximumOrderQuantity?: number;
  barcode?: string;
  offerEnabled: boolean;
  offerAmount?: number;
  offerStartsAt?: string;
  offerEndsAt?: string;
  offerLabel?: string;
  mediaIds: string[];
  attributeValues: Record<string, unknown>;
};

export type Props = {
  vendorId: string;
  productId: number;
  product: string;
  productTitle: string;
  categories?: unknown[];
  types?: any[];
  onImported?: () => void | Promise<void>;
};
