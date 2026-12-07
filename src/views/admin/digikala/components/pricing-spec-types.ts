export interface SmartDiscountVariant {
  id?: number;
  variant_id?: number;
  product_id?: number;
  title?: string;
  product_title?: string;
  product_image?: string;
  selling_price?: number;
  promotion_price?: number;
  max_allowable_price?: number;
  discount_percent?: number;
  smart_discount_percent?: number;
  cash_discount_percent?: number;
  limit?: number;
  order_limit?: number;
  started_at?: string;
  end_at?: string;
  status?: string;
  active?: boolean;
}

export interface EligibleVariant {
  id?: number;
  variant_id?: number;
  title?: string;
  product_title?: string;
  product_image?: string;
  selling_price?: number;
  min_discount_percent?: number;
  max_discount_percent?: number;
  current_discount_percent?: number;
}

export interface PriceSuggestion {
  variant_id?: number;
  title?: string;
  product_title?: string;
  product_image?: string;
  selling_price?: number;
  winning_price?: number;
  suggested_price?: number;
  rank?: number;
  has_buybox?: boolean;
}
