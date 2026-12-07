export type SbsStatus = '' | 'pending' | 'processed' | 'processing' | 'edited' | 'rejected';
export type SbsProvider = '' | 'seller' | 'seller_post';

export interface SbsOrderItem {
  rowIndex?: number;
  orderId?: number;
  shipmentId?: number;
  orderDate?: string;
  postPromiseDate?: string;
  deliveryDate?: string;
  promiseDate?: string;
  digiexpressPromiseDate?: string;
  digiexpress_allowed_date?: string;
  address?: { state?: string; city?: string; district?: string };
  shippingProvider?: string;
  trackingCode?: string;
  trackingCodeStatus?: string;
  postOrDigiexpressStatus?: string[];
  shippingNature?: { title?: string; text?: string; type?: string };
  itemCount?: number;
  shippingCost?: number;
  status?: { text?: string; text_fa?: string; level?: string };
  edited?: boolean;
  isDelayed?: boolean;
  isCancelled?: boolean;
}

export interface SbsRejectionOption {
  text?: string;
  value?: number;
}

export interface SbsVariant {
  title?: string;
  image_url?: string;
  count?: number;
  price?: number;
  orderItemId?: number;
  variantId?: number;
  productId?: number;
  sellerCode?: string;
  cancellation_id?: number;
  cancellation_reason?: string;
  cancellation_status?: boolean;
  cancellation_reasons_option?: SbsRejectionOption[];
}

export interface SbsShipmentDetail extends SbsOrderItem {
  customer_name?: string;
  customer_address?: string;
  customer_postal_code?: string;
  customer_phone_number?: string;
  nextStatus?: string;
  verificationCode?: string;
  isOrderLocked?: boolean;
  isCancelling?: boolean;
  isFailedDeliveryAvailable?: boolean;
  isFailedDeliveryButtonActive?: boolean;
  isDigiExpress?: boolean;
  variants?: SbsVariant[];
  itemRejectionOptions?: SbsRejectionOption[];
  shipmentRejectionOptions?: SbsRejectionOption[];
  failedShipmentOptions?: SbsRejectionOption[];
}

export interface SbsFilters {
  status: SbsStatus;
  provider: SbsProvider;
  search: string;
  /** `search[critical_only]` — commitment date already passed. */
  criticalOnly: boolean;
  /** `search[past]` — include past orders. */
  includePast: boolean;
}

export const DEFAULT_SBS_FILTERS: SbsFilters = {
  status: 'pending',
  provider: '',
  search: '',
  criticalOnly: false,
  includePast: false,
};

export const SBS_STATUS_LABELS: Record<Exclude<SbsStatus, ''>, string> = {
  pending: 'در انتظار',
  processing: 'در حال پردازش',
  processed: 'پردازش‌شده',
  edited: 'ویرایش‌شده',
  rejected: 'رد‌شده',
};

/** Documented `new_status` values for `PUT /ship-by-seller-orders/update-status`. */
export const SBS_NEXT_STATUS_LABELS: Record<string, string> = {
  processing: 'در حال پردازش',
  processed: 'پردازش‌شده',
  full_delivered_to_customer: 'تحویل کامل به مشتری',
};

export const SBS_PROVIDER_LABELS: Record<Exclude<SbsProvider, ''>, string> = {
  seller: 'ارسال توسط فروشنده',
  seller_post: 'ارسال با پست',
};
