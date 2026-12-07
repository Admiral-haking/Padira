import type { ProductStatus } from '@/business/model-access/catalog/Product';
import type {
  AttributeRecord,
  ProductDTO,
  ProductTypeOption,
  CategoryOption,
} from './product-dto-types';

export type VariantFormValue = {
  _id?: string;
  sku: string;
  active: boolean;
  priceModel: 'fixed' | 'per_unit';
  priceAmount?: number;
  /** Per-storefront prices keyed by site key; a missing key inherits priceAmount. */
  sitePrices?: Record<string, number | undefined>;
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
  attributeValues: AttributeRecord;
};

export type ProductFormValues = {
  productTypeId: string;
  title: string;
  slug: string;
  description: string;
  brand: string;
  seoTitle: string;
  seoDescription: string;
  videoUrl: string;
  model3d?: {
    mediaId: string;
    filename: string;
    autoRotate: boolean;
    initialRotation: number;
    backgroundColor: string;
    lightIntensity: number;
  };
  status: ProductStatus;
  showInCart: boolean;
  bundleProductIds: string[];
  attributeValues: AttributeRecord;
  categories: string[];
  variants: VariantFormValue[];
};

export type BulkPrice = { model: 'fixed' | 'per_unit'; amount: number; unitOfMeasure?: string };
export type BulkOffer = { amount: number; startsAt?: Date; endsAt?: Date; label?: string };
export type BulkVariant = { sku: string; price: BulkPrice; offer?: BulkOffer; active: boolean };

export interface ProductSaveFormProps {
  defaultValues?: ProductDTO | null;
  productTypes: ProductTypeOption[];
  categories: CategoryOption[];
  obj?: any;
}
