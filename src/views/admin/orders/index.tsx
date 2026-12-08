'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useMemo } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { RefreshCw, ReceiptText } from 'lucide-react';

import OrdersTable, { type OrdersTableInvoice } from './components/OrdersTable';
import OrderMetrics, { type StatusMetric } from './components/OrderMetrics';
import StatusFilterChips from './components/StatusFilterChips';
import SearchBox from '@/components/search';
import { AdminCard, AdminPage, AdminPageHeader } from '@/components/admin/page-shell';
import StatusBadge from '@/components/admin/status-badge';
import { faNumber } from '@/components/admin/admin-tokens';
import { formatToman, INVOICE_STATUSES, type InvoiceStatus } from './constants';

export interface OrdersAdminViewProps {
  page?: number;
  status?: string | null;
  q?: string | null;
}

interface OrdersApiResponse {
  invoices: OrdersTableInvoice[];
  page: number;
  pages: number;
  totalCount: number;
  totalRevenue: number;
  statusMetrics: StatusMetric[];
  currentStatus: 'all' | InvoiceStatus;
  operationMetrics?: {
    paidWithoutProgress: number;
    packagedWithoutTracking: number;
  };
}

const fetcher = async (url: string): Promise<OrdersApiResponse> => {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const message = (await response.text().catch(() => '')) || response.statusText;
    throw new Error(message || 'خطا در دریافت سفارش‌ها');
  }
  return response.json();
};

function normalizePage(value?: number): number {
  if (!value || Number.isNaN(value) || value < 1) {
    return 1;
  }
  return Math.floor(value);
}

function normalizeStatus(value?: string | null): 'all' | InvoiceStatus {
  if (!value) return 'all';
  return (INVOICE_STATUSES.includes(value as InvoiceStatus) ? value : 'all') as
    | 'all'
    | InvoiceStatus;
}

export default function OrdersAdminView({ page = 1, status, q }: OrdersAdminViewProps) {
  const currentPage = normalizePage(page);
  const currentStatus = normalizeStatus(status);
  const endpoint = useMemo(() => {
    const params = new URLSearchParams();
    params.set('page', currentPage.toString());
    if (currentStatus !== 'all') {
      params.set('status', currentStatus);
    }
    const query = q?.trim();
    if (query) {
      params.set('q', query);
    }
    return `/api/admin/orders?${params.toString()}`;
  }, [currentPage, currentStatus, q]);

  const { data, error, isLoading, mutate } = useRequestCache(endpoint, fetcher, {
    keepPreviousData: true,
  });

  if (error) {
    return (
      <AdminPage maxWidth="lg">
        <Alert className="border-destructive/40 text-destructive" role="alert">
          {error instanceof Error ? error.message : 'خطا در دریافت سفارش‌ها'}
        </Alert>
      </AdminPage>
    );
  }

  const totalCount = data?.totalCount ?? 0;
  const totalRevenue = data?.totalRevenue ?? 0;
  const metrics =
    data?.statusMetrics ??
    INVOICE_STATUSES.map<StatusMetric>((statusKey) => ({
      status: statusKey,
      count: 0,
      revenue: 0,
    }));
  const invoices = data?.invoices ?? [];
  const pages = data?.pages ?? 1;
  const resolvedStatus = data?.currentStatus ?? currentStatus;
  const operationMetrics = data?.operationMetrics ?? {
    paidWithoutProgress: 0,
    packagedWithoutTracking: 0,
  };

  const needsAction =
    operationMetrics.paidWithoutProgress > 0 || operationMetrics.packagedWithoutTracking > 0;

  return (
    <AdminPage>
      <AdminPageHeader
        icon={<ReceiptText aria-hidden className="size-5" />}
        title="مدیریت سفارش‌ها و فاکتورها"
        subtitle={`${faNumber(totalCount)} سفارش پردازش شده — مجموع ${formatToman(totalRevenue)}`}
        actions={
          <Button size="sm" variant="outline" onClick={() => void mutate()} disabled={isLoading}>
            <RefreshCw aria-hidden className={isLoading ? 'size-4 animate-spin' : 'size-4'} />
            {isLoading ? 'در حال بارگیری…' : 'به‌روزرسانی'}
          </Button>
        }
      />

      <OrderMetrics totalCount={totalCount} metrics={metrics} />

      <AdminCard
        tone={needsAction ? 'warning' : 'default'}
        title="وضعیت عملیاتی سفارش‌ها"
        description="سفارش‌هایی که بعد از پرداخت هنوز نیاز به اقدام دارند."
        actions={
          <>
            <StatusBadge
              tone={operationMetrics.paidWithoutProgress ? 'warning' : 'success'}
              label={`پرداخت‌شده بدون آماده‌سازی: ${faNumber(operationMetrics.paidWithoutProgress)}`}
              size="medium"
            />
            <StatusBadge
              tone={operationMetrics.packagedWithoutTracking ? 'warning' : 'success'}
              label={`ارسال‌شده بدون کد رهگیری: ${faNumber(operationMetrics.packagedWithoutTracking)}`}
              size="medium"
            />
          </>
        }
      >
        <div className="flex min-w-0 flex-col items-stretch gap-3 md:flex-row md:items-center">
          <div className="min-w-0 md:max-w-[420px] md:flex-[1_1_280px]">
            <SearchBox
              onSearchUrl="/admin/orders"
              initialQuery={q ?? ''}
              preserveQueryParams
              placeholder="جست‌وجو: کد سفارش، نام، تلفن یا کد تراکنش"
            />
          </div>
          <StatusFilterChips currentStatus={resolvedStatus} query={q ?? undefined} />
        </div>
      </AdminCard>

      <OrdersTable
        invoices={invoices}
        page={currentPage}
        pages={pages}
        onRefresh={() => void mutate()}
        loading={isLoading}
      />
    </AdminPage>
  );
}
