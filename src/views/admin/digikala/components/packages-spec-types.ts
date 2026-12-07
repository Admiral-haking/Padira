export interface PackageItem {
  id: number;
  package_id?: string;
  status: string;
  status_title?: string;
  created_at: string;
  updated_at?: string;
  warehouse_id?: number;
  warehouse_name?: string;
  shipment_type?: string;
  tracking_code?: string;
  items_count?: number;
  items?: { product_variant_id: number; title?: string; quantity: number }[];
  can_delete?: boolean;
}

export interface PackagesData {
  pager?: { page: number; item_per_page: number; total_pages: number; total_rows: number };
  items: PackageItem[];
}

export interface Warehouse {
  id: number;
  title: string;
}

export interface PackageDetailItem {
  product_variant_id?: number;
  variant_id?: number;
  title?: string;
  quantity?: number;
  image?: string;
  dkpc?: number | string;
  price?: number;
}
