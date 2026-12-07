export interface VariantItem {
  id: number;
  image_src: string;
  product_id: number;
  product_variant_id: number;
  product_url: string;
  supplier_code: string;
  title: string;
  product_title: string;
  active: boolean;
  lead_time: number;
  price_sale: number;
  cash_selling_price: number;
  credit_increase_percentage: number;
  marketplace_seller_stock: number;
  warehouse_stock: number;
  on_the_way_stock: number;
  is_buy_box_winner: boolean;
  is_sku_winner: boolean;
  is_in_promotion: boolean;
  is_archived: boolean;
  main_category_title: string;
  sku_config: { color: string; size: string };
  theme_values: { themeLabel: string; themeValue: { titleFa: string } }[];
}

export interface VariantsPager {
  page: number;
  item_per_page: number;
  total_pages: number;
  total_rows: number;
}

export interface VariantsData {
  pager: VariantsPager;
  items: VariantItem[];
}
