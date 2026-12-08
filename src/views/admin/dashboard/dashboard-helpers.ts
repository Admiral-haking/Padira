import { axiosRequest } from '@/utils/axios-request';
import { DateTime } from 'luxon';

export const currencyFormatter = new Intl.NumberFormat('fa-IR');
export const percentFormatter = new Intl.NumberFormat('fa-IR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});
export const dateFormatter = new Intl.DateTimeFormat('fa-IR', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

export const TEHRAN_ZONE = 'Asia/Tehran';

export type TrendRange = 'week' | 'month' | 'quarter';

export type InvoiceStatus = 'draft' | 'pending' | 'paid' | 'canceled' | 'refunded';

export interface SeriesPoint {
  date: string;
  total: number;
}

export interface DashboardData {
  /**
   * The storefront this admin panel belongs to.
   *
   * The heading used to hard-code "پادیرا", so پادیرا's dashboard greeted its
   * operators with the other store's name. Both repos share this component, so
   * the name has to travel with the data rather than be written into the view.
   */
  siteName?: string;
  lastUpdated: string;
  stats: {
    salesToday: { value: number; change: number };
    ordersToday: { value: number; change: number };
    pendingOrders: { value: number; change: number };
    activeCustomers: { value: number; change: number };
  };
  revenueSeries: {
    week: SeriesPoint[];
    month: SeriesPoint[];
    quarter: SeriesPoint[];
  };
  topProducts: Array<{
    productId?: string;
    title: string;
    variantSummary?: string;
    revenue: number;
    units: number;
  }>;
  recentOrders: Array<{
    id: string;
    number: string;
    customer: string;
    total: number;
    status: InvoiceStatus;
    createdAt: string;
    city?: string;
    items: number;
  }>;
  statusBreakdown: Array<{
    status: InvoiceStatus;
    count: number;
    value: number;
  }>;
  conversion: {
    rate: number;
    paid: number;
    total: number;
  };
  inventoryRisk?: {
    total: number;
    critical: number;
    warning: number;
  };
  sla?: {
    paidNotStarted: number;
    preparationOverdue: number;
    shippingOverdue: number;
    pendingPaymentOverdue: number;
    breachedTotal: number;
  };
  holoo?: {
    enabled: boolean;
    running: boolean;
    pendingTotal: number;
    pendingInvoices: number;
    pendingTrackers: number;
    pendingReturns: number;
    deferredTotal: number;
    lastRunAt: number | null;
  };
}

export interface DashboardResponse {
  data: DashboardData;
}

export type AccentKey = 'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'error';

export interface StatCardItem {
  id: string;
  title: string;
  metric: number;
  suffix?: string;
  change: number;
  icon: React.ElementType;
  accentKey: AccentKey;
  trend?: number[];
}

export type DashboardStatusColor =
  | 'default'
  | 'primary'
  | 'secondary'
  | 'success'
  | 'warning'
  | 'error'
  | 'info';

export async function fetchDashboard(url: string): Promise<DashboardResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const message = await response.text().catch(() => '');
    throw new Error(message || 'خطا در دریافت داده‌های داشبورد');
  }
  return response.json() as Promise<DashboardResponse>;
}

export const statusIntentions: Record<
  InvoiceStatus,
  { label: string; color: DashboardStatusColor }
> = {
  draft: { label: 'پیش‌نویس', color: 'default' },
  pending: { label: 'در انتظار پرداخت', color: 'info' },
  paid: { label: 'پرداخت شده', color: 'success' },
  canceled: { label: 'لغو شده', color: 'error' },
  refunded: { label: 'مرجوع شده', color: 'secondary' },
};

export function formatSeriesLabel(range: TrendRange, isoDate: string): string {
  const date = DateTime.fromISO(isoDate, { zone: TEHRAN_ZONE }).setLocale('fa-IR');
  if (!date.isValid) {
    return isoDate;
  }
  if (range === 'week') {
    return date.toLocaleString({ weekday: 'long' });
  }
  if (range === 'month') {
    return date.toFormat('d LLL');
  }
  return date.toLocaleString({ month: 'long' });
}

export function formatOrderTimestamp(isoDate: string): string {
  const date = DateTime.fromISO(isoDate, { zone: TEHRAN_ZONE }).setLocale('fa-IR');
  if (!date.isValid) {
    return isoDate;
  }
  return date.toFormat('HH:mm - d LLL');
}

export function clampRate(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (value < 0) {
    return 0;
  }
  if (value > 100) {
    return 100;
  }
  return value;
}
