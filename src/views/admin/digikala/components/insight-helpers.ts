import { axiosRequest } from '@/utils/axios-request';
import { toast } from 'sonner';

export function exportCsv(
  filename: string,
  rows: Record<string, unknown>[],
  columns: { key: string; label: string }[],
) {
  if (!rows.length) {
    toast.error('داده‌ای برای خروجی وجود ندارد');
    return;
  }
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map((c) => esc(c.label)).join(',');
  const body = rows.map((row) => columns.map((c) => esc(row[c.key])).join(',')).join('\n');
  const csv = '﻿' + header + '\n' + body; // BOM for Excel UTF-8
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toast.success('خروجی CSV دانلود شد');
}

export function toman(rial: number) {
  if (!rial) return '۰';
  const t = Math.round(rial / 10);
  if (t >= 1_000_000_000) return `${(t / 1_000_000_000).toFixed(1)} میلیارد`;
  if (t >= 1_000_000) return `${(t / 1_000_000).toFixed(1)} میلیون`;
  return t.toLocaleString('fa-IR');
}

export function n(v: number) {
  return v.toLocaleString('fa-IR');
}

export function callProxy(vendorId: string, path: string, signal?: AbortSignal) {
  const sep = path.includes('?') ? '&' : '?';
  return axiosRequest(
    `/api/digikala/open-api/${path}${sep}vendorId=${encodeURIComponent(vendorId)}`,
    {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal,
    },
  ).then(async (r) => {
    const json = await r.json().catch(() => null);
    if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
    return json;
  });
}

export function pickFinancialAmount(obj: unknown): number {
  if (!obj || typeof obj !== 'object') return 0;
  const record = obj as Record<string, unknown>;
  const blocked = /tax|discount|commission|vat|fee|count|id$|page/i;
  const priority = [
    /settle/i,
    /payable/i,
    /payment/i,
    /final/i,
    /total/i,
    /amount/i,
    /price/i,
    /balance|credit|value/i,
  ];
  const numericKeys = Object.keys(record).filter(
    (k) =>
      typeof record[k] === 'number' && Number.isFinite(record[k] as number) && !blocked.test(k),
  );
  for (const re of priority) {
    const key = numericKeys.find((k) => re.test(k));
    if (key) return Number(record[key]);
  }
  // Nested { amount } / { value } objects.
  for (const k of Object.keys(record)) {
    const v = record[k];
    if (v && typeof v === 'object') {
      const inner = v as Record<string, unknown>;
      const candidate = inner.amount ?? inner.value;
      if (typeof candidate === 'number' && Number.isFinite(candidate)) return candidate;
    }
  }
  return 0;
}

export const RANGE_OPTIONS = [
  { value: 'last_7_days', label: '۷ روز' },
  { value: 'last_14_days', label: '۱۴ روز' },
  { value: 'last_30_days', label: '۳۰ روز' },
  { value: 'before_last_14_days', label: '۱۴ روز قبل' },
];

export interface ChartItem {
  label: string;
  revenue: number;
  orders: number;
  date?: string;
}

export interface TrendKpi {
  netSales: number;
  netSalesPct: number;
  orderCount: number;
  orderCountPct: number;
  itemsSold: number;
  itemsSoldPct: number;
  visitCount: number;
  visitCountPct: number;
}

export interface SalesReportItem {
  product_id?: number;
  title?: string;
  category_title?: string;
  image?: string;
  net_sales_amount?: number;
  gross_sales_amount?: number;
  net_item_sold?: number;
  gross_item_sold?: number;
  order_count?: number;
  visit_count?: number;
  conversion_rate?: number;
  [key: string]: unknown;
}

export interface InvoiceRow {
  id?: number;
  invoice_id?: number;
  title?: string;
  status?: string;
  status_title?: string;
  amount?: number;
  payable_amount?: number;
  settlement_amount?: number;
  date?: string;
  created_at?: string;
  [key: string]: unknown;
}

export interface InvoiceNotation {
  id?: number;
  title?: string;
  item_count?: number | string;
  total_amount?: number | string;
  calculation_model_type?: string;
}

export interface InvoiceDetails {
  start_date?: string;
  end_date?: string;
  vat_amount?: number;
  total_income?: number;
  total_paid_amount?: number | null;
  cash?: { maturity_date?: string; total_amount?: number; status?: { title?: string } };
  credit?: { maturity_date?: string; total_amount?: number; status?: { title?: string } };
  payout_order_status?: { title?: string };
  sales?: { notations?: InvoiceNotation[]; total_amount?: number | string };
  sales_return?: { notations?: InvoiceNotation[]; total_amount?: number | string };
  others?: { notations?: InvoiceNotation[]; total_amount?: number | string };
  [key: string]: unknown;
}
