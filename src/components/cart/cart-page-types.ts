import type { CartLine } from '@/hooks/cart/useCart';

export type UpsellProduct = {
  id: string;
  slug: string;
  title: string;
  finalPrice: number;
  originalPrice?: number;
  discountPercent?: number;
  inStock: boolean;
  imageUrl?: string;
  algo?: 'copurchase' | 'category' | 'curated' | 'explicit_bundle';
  line: CartLine;
};

export type UpsellProductResponse = {
  products: UpsellProduct[];
};

export type VariantConstraint = {
  minimumOrderQuantity?: number;
  maximumOrderQuantity?: number;
};
