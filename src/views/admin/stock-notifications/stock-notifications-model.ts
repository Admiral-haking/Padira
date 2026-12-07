export type StatusFilter = 'all' | 'pending' | 'notified' | 'cancelled';

export type StockNotificationItem = {
  _id: string;
  kind?: 'stock' | 'price_drop';
  productId: string;
  productSlug: string;
  productTitle?: string;
  phone: string;
  targetPrice?: number;
  lastKnownPrice?: number;
  status: 'pending' | 'notified' | 'cancelled';
  createdAt: string;
  notifiedAt?: string | null;
};

export type ListResponse = {
  data?: {
    items: StockNotificationItem[];
    total: number;
    page: number;
    limit: number;
    pendingTotal: number;
  };
  error?: string;
};

export const STATUS_LABEL: Record<StockNotificationItem['status'], string> = {
  pending: 'در انتظار',
  notified: 'اطلاع داده شد',
  cancelled: 'لغو شده',
};

export const STATUS_COLOR: Record<
  StockNotificationItem['status'],
  'warning' | 'success' | 'default'
> = {
  pending: 'warning',
  notified: 'success',
  cancelled: 'default',
};

export const KIND_LABEL: Record<'stock' | 'price_drop', string> = {
  stock: 'موجودی',
  price_drop: 'کاهش قیمت',
};

export const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'همه' },
  { value: 'pending', label: 'در انتظار' },
  { value: 'notified', label: 'اطلاع‌داده‌شده' },
  { value: 'cancelled', label: 'لغو‌شده' },
];

export const STOCK_NOTIFICATION_COLUMNS = [
  'کالا',
  'نوع',
  'شمارهٔ موبایل',
  'قیمت هدف',
  'وضعیت',
  'تاریخ درخواست',
  'تاریخ اطلاع',
  'اقدام',
] as const;

export function formatStockNotificationDate(value?: string | null): string {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short', timeStyle: 'short' }).format(
      new Date(value),
    );
  } catch {
    return '—';
  }
}
