import type { MarketplaceConnectionState } from '@/services/catalog/marketplace-connection-state';

interface Price {
  model: string;
  amount: number;
  costPrice?: number;
  unitOfMeasure: string;
}

interface Offer {
  amount: number;
  startsAt?: string;
  endsAt?: string;
  label?: string;
}

/** Price this variant is sold at on one storefront. Absent = sold at `price`. */
interface SitePrice {
  site: string;
  amount: number;
  costPrice?: number;
  offer?: Offer;
}

interface Inventory {
  trackingUnit: string;
  /** موجودی در دسترس (قابل فروش) = baseQuantity − sum(reservations). */
  quantity: number;
  /** موجودی اصلی/فیزیکی. When absent, equals quantity (no reservations yet). */
  baseQuantity?: number;
  reservations?: { site?: number; digikala?: number; snapp?: number; basalaam?: number };
  lowStockThreshold: number;
}

interface ProductReference {
  _id: string;
  title: string;
  slug: string;
  status: string;
}

interface VariantAttributeValue {
  key: string;
  value: unknown;
}

interface DgkItem {
  _id: string;
  productId: string;
  variantId: string;
  barcode: string;
  dgkVariantId: number;
  dgkProductId: number;
  quantity: number;
  active?: boolean;
  archived?: boolean;
  linkageIssue?: string;
  warehouseStock?: number;
  displayName: string;
  vendorId: string;
  createdAt: string;
  updatedAt: string;
  price: number;
  promotionPrice?: number;
  referencePrice?: number;
  digikalaReservation?: number;
  sellerReservation?: number;
  __v: number;
}
interface BslItem {
  _id: string;
  productId: string;
  variantId: string;
  barcode: string;
  bslVariantId: number;
  bslProductId: number;
  quantity: number;
  displayName: string;
  vendorId: string;
  createdAt: string;
  updatedAt: string;
  price: number;
  specialPrice?: number;
  sku: string;
  __v: number;
  active?: boolean;
  archived?: boolean;
  linkageIssue?: string;
}
export interface SnpItem {
  productId?: string;
  variantId?: string;
  barcode: string;
  snpProductId: string;
  quantity: number;
  displayName: string;
  vendorId: string;
  price: number;
  specialPrice?: number;
  createdAt: string;
  updatedAt: string;
  active?: boolean;
  archived?: boolean;
  linkageIssue?: string;
  _id: string;
}

export interface VariantResponse {
  displayName: string;
  _id: string;
  sku: string;
  price: Price;
  sitePrices?: SitePrice[];
  offer: Offer;
  inventory: Inventory;
  mediaIds: string[];
  barcode: string;
  active: boolean;
  colorKey: string;
  colorName: string;
  colorSwatches: string[];
  colorFamily: string;
  attributeValues?: VariantAttributeValue[];
  createdAt: string;
  updatedAt: string;
  product: ProductReference;
  dgk: DgkItem[];
  bsl: BslItem[];
  snp: SnpItem[];
  marketplaceConnection?: {
    dgk: MarketplaceConnectionState;
    bsl: MarketplaceConnectionState;
    snp: MarketplaceConnectionState;
  };
  holooStockLimit?: {
    enabled: boolean;
    barcode: string;
    max?: number;
    holooFew?: number;
    source?: 'holoo' | 'warehouse';
    reason?: string;
  };
  marketplaceStockBuffer?: number;
}
