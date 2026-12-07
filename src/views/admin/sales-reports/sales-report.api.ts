import { axiosRequest } from '@/utils/axios-request';
import type { SalesReportResponse } from './sales-report.types';

export async function fetchSalesReport(url: string): Promise<SalesReportResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok)
    throw new Error((await response.text().catch(() => '')) || 'خطا در دریافت گزارش فروش');
  return response.json();
}
