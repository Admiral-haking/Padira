export type OrderHistoryType = 'processed' | 'returned' | 'canceled';
export type OrderHistoryShipping = '' | 'seller' | 'digikala' | 'nearby';

export interface HistoryOrderSerial {
  serial?: string;
  order_shipped_at?: string;
  return_to_warehouse_at?: string;
  warehouse_title?: string;
  serial_status?: string;
  return_reason?: string;
}

export interface HistoryOrderItem {
  product_variant_title?: string;
  product_id?: number;
  product_variant_id?: number;
  order_id?: number;
  shipment_id?: number;
  order_created_at?: string;
  order_status?: { key?: string; title?: string };
  category?: string;
  product_supplier_code?: string;
  product_url?: string;
  image_src?: string;
  payment_type?: { key?: string; title?: string };
  sell_type?: { key?: string; title?: string };
  shipping_type?: { key?: string; title?: string };
  unit_discount?: number;
  unit_price?: number;
  lead_time?: number;
  serials?: HistoryOrderSerial[];
  quantity?: number;
  discount_type?: string;
  total_price?: number;
  cancellation_info?: { title?: string; reason?: string } | null;
  seller_voucher_title?: string;
  seller_voucher_amount?: string | number;
  dual_price_tag?: string;
  extra_commission_tag?: string;
}

export interface OrderHistoryFilters {
  orderType: OrderHistoryType;
  shippingType: OrderHistoryShipping;
  search: string;
  /** `YYYY-MM-DD` (Jalali field output) or empty. */
  from: string;
  to: string;
}

export type OrderHistoryResponse = {
  items?: HistoryOrderItem[];
  pager?: { page?: number; total_pages?: number; total_rows?: number; item_per_page?: number };
};

export const DEFAULT_ORDER_HISTORY_FILTERS: OrderHistoryFilters = {
  orderType: 'processed',
  shippingType: '',
  search: '',
  from: '',
  to: '',
};

export const ORDER_TYPE_LABELS: Record<OrderHistoryType, string> = {
  processed: 'پردازش‌شده',
  returned: 'مرجوعی',
  canceled: 'لغو‌شده',
};

export const SHIPPING_TYPE_LABELS: Record<Exclude<OrderHistoryShipping, ''>, string> = {
  seller: 'ارسال توسط فروشنده',
  digikala: 'ارسال توسط دیجی‌کالا',
  nearby: 'فروشگاه نزدیک',
};

export const SERIAL_STATUS_LABELS: Record<string, string> = {
  pending: 'در انتظار',
  processing: 'در حال پردازش',
  processed: 'پردازش‌شده',
  return_pending: 'در انتظار مرجوعی',
  return_processing: 'مرجوعی در جریان',
  return_processed: 'مرجوع‌شده',
};
