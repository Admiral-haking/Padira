export interface LightningProduct {
  product_id?: number;
  id?: number;
  title?: string;
  product_title?: string;
  image?: string;
  product_image?: string;
  variants?: LightningVariant[];
}

export interface LightningVariant {
  id?: number;
  variant_id?: number;
  product_id?: number;
  title?: string;
  price?: number;
  selling_price?: number;
  min_discount_percent?: number;
  max_discount_percent?: number;
}

export interface LightningBid {
  id?: number;
  bid_id?: number;
  promotion_id?: number;
  product_id?: number;
  dkp?: number;
  variant_id?: number;
  product_title?: string;
  variant_title?: string;
  product_image?: string;
  discount_percent?: number;
  selling_price?: number;
  promotion_price?: number;
  status?: string;
  promotion_title?: string;
  start_at?: string;
  end_at?: string;
  payment_method?: string;
  min_bid?: number;
  max_bid?: number;
  auto_raise?: number;
  final_bid_amount?: number;
  bid_count?: number;
}
