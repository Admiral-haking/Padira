'use client';

import { useMemo, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { BarChart3, Download, Loader2, RefreshCw } from 'lucide-react';
import useRequestCache from '@/hooks/use-request-cache';
import type {
  RangePreset,
  ReportMode,
  SalesReportItem,
  SalesReportResponse,
} from './sales-report.types';
import { fetchSalesReport } from './sales-report.api';
import { filterSalesReportItems, toCsv } from './sales-report.utils';
import ReportFilters from './components/SalesReportFilters';
import ReportSummary from './components/ReportSummary';
import SalesReportTable from './components/SalesReportTable';

export default function SalesReportsAdminView() {
  const [range, setRange] = useState<RangePreset>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [mode, setMode] = useState<ReportMode>('all');
  const [platformFilter, setPlatformFilter] = useState('all');

  const endpoint = useMemo(() => {
    const params = new URLSearchParams();
    params.set('range', range);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    return `/api/admin/sales-reports?${params.toString()}`;
  }, [from, range, to]);

  const { data, error, isLoading, mutate } = useRequestCache(endpoint, fetchSalesReport, {
    keepPreviousData: true,
  });

  const items = useMemo(() => {
    return filterSalesReportItems(data?.items ?? [], mode, platformFilter);
  }, [data?.items, mode, platformFilter]);

  const downloadCsv = () => {
    const blob = new Blob(['\uFEFF' + toCsv(items)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sales-report-${range}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const selectedPlatformLabel = useMemo(() => {
    if (platformFilter === 'all') return 'تجمیع همه پلتفرم‌ها';
    const row = data?.platformSummary.find(
      (item) => `${item.platform}:${item.vendorId}` === platformFilter,
    );
    return row ? `${row.platformLabel} - ${row.vendorLabel}` : 'پلتفرم انتخاب‌شده';
  }, [data?.platformSummary, platformFilter]);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-[1536px] px-3 py-5 sm:px-4 md:px-6 md:py-8">
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          {error instanceof Error ? error.message : 'خطا در دریافت گزارش'}
        </Alert>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1536px] px-3 py-5 sm:px-4 md:px-6 md:py-8">
      <div className="space-y-5">
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <BarChart3 aria-hidden="true" className="size-5 shrink-0 text-primary" />
              <h1 className="text-xl font-black sm:text-2xl">گزارش فروش کالاها</h1>
            </div>
            <p className="text-sm text-muted-foreground">
              گزارش کامل فروش به تفکیک کالا، واریانت، تعداد، مبلغ، موجودی و کالاهای بدون فروش.
            </p>
            <p className="text-xs text-muted-foreground">
              نمایش فعلی: {selectedPlatformLabel} | {items.length.toLocaleString('fa-IR')} ردیف
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void mutate()}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <RefreshCw aria-hidden="true" className="size-4" />
              )}
              بروزرسانی
            </Button>
            <Button type="button" onClick={downloadCsv} disabled={!items.length}>
              <Download aria-hidden="true" className="size-4" />
              خروجی CSV
            </Button>
          </div>
        </header>

        <ReportFilters
          range={range}
          from={from}
          to={to}
          mode={mode}
          platformFilter={platformFilter}
          platformSummary={data?.platformSummary ?? []}
          onRangeChange={setRange}
          onFromChange={setFrom}
          onToChange={setTo}
          onModeChange={setMode}
          onPlatformChange={setPlatformFilter}
        />

        {isLoading && !data ? (
          <div role="status" className="flex items-center justify-center gap-2 py-16 text-primary">
            <Loader2 aria-hidden="true" className="size-6 animate-spin" />
            <span className="text-sm text-muted-foreground">در حال دریافت گزارش فروش…</span>
          </div>
        ) : null}

        {data ? (
          <>
            <ReportSummary data={data} />
            <SalesReportTable items={items} />
          </>
        ) : null}
      </div>
    </main>
  );
}
