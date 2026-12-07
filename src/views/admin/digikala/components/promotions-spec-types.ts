export interface Promotion {
  id: number;
  title?: string;
  name?: string;
  start_at?: string;
  end_at?: string;
  status?: string;
  type?: string;
  discount_percent?: number;
  joined_variants_count?: number;
}

export interface PromotionVariant {
  id: number;
  promotion_id?: number;
  variant_id?: number;
  variant_title?: string;
  product_title?: string;
  product_image?: string;
  price?: number;
  selling_price?: number;
  discount_percent?: number;
  status?: string;
  created_at?: string;
}

export interface EligibleVariant {
  id: number;
  title?: string;
  product_title?: string;
  product_image?: string;
  price?: number;
  selling_price?: number;
  discount_percent?: number;
}
