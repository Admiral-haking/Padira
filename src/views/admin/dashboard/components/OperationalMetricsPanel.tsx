'use client';

import Link from 'next/link';
import { Gauge, TrendingDown, TriangleAlert } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import useRequestCache from '@/hooks/use-request-cache';
import { axiosRequest } from '@/utils/axios-request';
import type { OperationalMetrics } from '@/services/observability/operational-metrics';
import { readoutSx } from '../dashboard-tokens';
import DashboardPanel from './DashboardPanel';

const CHANNEL_LABELS: Record<string, string> = {
  digikala: 'دیجی‌کالا',
  snapp: 'اسنپ‌شاپ',
  basalaam: 'باسلام',
};

const SYNC_TYPE_LABELS: Record<string, string> = {
  'orders-from-services': 'دریافت سفارش‌ها',
  'stock-from-services': 'خواندن موجودی',
  'stock-to-services': 'ارسال موجودی',
  'basalaam-bulk-republish': 'انتشار گروهی باسلام',
  'basalaam-bulk-archive': 'بایگانی گروهی باسلام',
};

const DISABLED_CHANNELS = new Set(['digikala', 'snapp', 'basalaam']);
const DISABLED_SYNC_TYPES = new Set(Object.keys(SYNC_TYPE_LABELS));

const ALERT_STATUS_LABELS: Record<string, string> = {
  sent: 'ارسال‌شده',
  failed: 'ناموفق',
  skipped: 'تکراری/ردشده',
};

const fa = (value: number) => value.toLocaleString('fa-IR', { maximumFractionDigits: 2 });

const fetcher = async (url: string): Promise<OperationalMetrics> => {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) throw new Error('دریافت متریک‌های عملیاتی ناموفق بود.');
  return response.json() as Promise<OperationalMetrics>;
};

function Metric({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'error' | 'success';
}) {
  return (
    <div
      className="min-w-24 cursor-help"
      title={hint}
      aria-label={hint ? `${label}: ${hint}` : label}
    >
      <span className="block text-xs text-muted-foreground">{label}</span>
      <span
        className={`text-lg font-extrabold tabular-nums ${
          tone === 'error'
            ? 'text-destructive'
            : tone === 'success'
              ? 'text-success'
              : 'text-foreground'
        }`}
        style={readoutSx}
      >
        {value}
      </span>
    </div>
  );
}

/** Operational metrics that remain relevant after marketplace integrations are disabled. */
export default function OperationalMetricsPanel() {
  const { data, error, isLoading } = useRequestCache<OperationalMetrics>(
    '/api/admin/operational-metrics?hours=24',
    fetcher,
    { refreshInterval: 300_000 },
  );

  if (isLoading && !data) {
    return <DashboardPanel title="عملیات ۲۴ ساعت اخیر" state="loading" />;
  }
  if (error) {
    return (
      <DashboardPanel
        title="عملیات ۲۴ ساعت اخیر"
        state="error"
        errorMessage="متریک‌های عملیاتی در دسترس نیستند؛ دوباره تلاش کنید."
      />
    );
  }

  const oversell = data?.oversellEvents ?? 0;
  const failedAlerts = data?.alertDelivery.find((row) => row.status === 'failed')?.count ?? 0;
  const shortfallByChannel = (data?.shortfallByChannel ?? []).filter(
    (row) => !DISABLED_CHANNELS.has(row.channel),
  );
  const syncDurations = (data?.syncDurations ?? []).filter(
    (row) => !DISABLED_SYNC_TYPES.has(row.type),
  );

  return (
    <DashboardPanel title="عملیات ۲۴ ساعت اخیر">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Gauge aria-hidden className="size-4 text-muted-foreground" />
          <h2 className="text-[0.906rem] font-extrabold">عملیات ۲۴ ساعت اخیر</h2>
          {oversell > 0 ? (
            <Badge variant="destructive">
              <TriangleAlert aria-hidden />
              {fa(oversell)} oversell
            </Badge>
          ) : (
            <Badge variant="outline" className="border-success/50 text-success">
              بدون oversell
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap gap-x-7 gap-y-4">
          <Metric
            label="فروش بدون موجودی"
            value={fa(data?.oversellUnits ?? 0)}
            tone={oversell > 0 ? 'error' : 'success'}
            hint="مجموع واحدهایی که در ledger مارکت‌پلیس بدون موجودی پشتوانه فروخته شدند."
          />
          {shortfallByChannel.map((row) => (
            <Metric
              key={row.channel}
              label={`کسری ${CHANNEL_LABELS[row.channel] ?? row.channel}`}
              value={fa(row.units)}
              tone="error"
              hint={`${fa(row.events)} رویداد کسری در این کانال.`}
            />
          ))}
          {syncDurations.map((row) => (
            <Metric
              key={row.type}
              label={`زمان ${SYNC_TYPE_LABELS[row.type] ?? row.type}`}
              value={`${fa(row.averageSeconds)}s`}
              hint={`میانگین ${fa(row.runs)} اجرای موفق؛ بیشترین ${fa(row.maxSeconds)} ثانیه.`}
            />
          ))}
          {(data?.alertDelivery ?? []).map((row) => (
            <Metric
              key={row.status}
              label={`هشدار ${ALERT_STATUS_LABELS[row.status] ?? row.status}`}
              value={fa(row.count)}
              tone={row.status === 'failed' && row.count > 0 ? 'error' : 'default'}
            />
          ))}
        </div>

        {failedAlerts > 0 ? (
          <Alert className="flex flex-wrap items-center justify-between gap-2 border-warning/40 bg-warning/10 text-foreground">
            <div className="flex items-center gap-2">
              <TrendingDown aria-hidden className="size-4 text-warning-foreground" />
              <span>
                {fa(failedAlerts)} هشدار ادمین ارسال نشده است؛ ممکن است هشدارهای موجودی به دست شما
                نرسیده باشد.
              </span>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/admin/bale">مشاهده گزارش بله</Link>
            </Button>
          </Alert>
        ) : null}
      </div>
    </DashboardPanel>
  );
}
