import { axiosRequest } from '@/utils/axios-request';
import type {
  InventoryComparisonResponse,
  PaletteColorKey,
  ServiceName,
} from './inventory-comparison-types';

export const numberFormatter = new Intl.NumberFormat('fa-IR');

export const colorVar = (key: PaletteColorKey) => `var(--mui-palette-${key}-main)`;
export const colorAlpha = (key: PaletteColorKey, opacity: number) =>
  `rgba(var(--mui-palette-${key}-mainChannel) / ${opacity})`;

export const serviceLabels: Record<ServiceName, { label: string; colorKey: PaletteColorKey }> = {
  digikala: { label: 'دیجی‌کالا', colorKey: 'error' },
  snapp: { label: 'اسنپ', colorKey: 'success' },
  basalaam: { label: 'باسلام', colorKey: 'warning' },
};

export async function fetcher(url: string): Promise<InventoryComparisonResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const message =
      payload && typeof payload === 'object' ? String(payload.error || payload.message || '') : '';
    throw new Error(message || 'دریافت مقایسه موجودی ناموفق بود.');
  }
  return response.json() as Promise<InventoryComparisonResponse>;
}

export function buildUrl(filters: {
  page: number;
  q: string;
  status: string;
  service?: string;
  risk?: string;
}) {
  const params = new URLSearchParams();
  params.set('page', String(filters.page));
  params.set('limit', '25');
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.status) params.set('status', filters.status);
  if (filters.service) params.set('service', filters.service);
  if (filters.risk) params.set('risk', filters.risk);
  return `/api/admin/inventory-comparison?${params.toString()}`;
}
