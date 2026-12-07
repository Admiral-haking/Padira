'use client';

import { Alert, Box, Button, Chip, Stack, Tooltip, Typography } from '@mui/material';
import { SpeedRounded, TrendingDownRounded, WarningAmberRounded } from '@mui/icons-material';
import Link from 'next/link';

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
  const body = (
    <Box sx={{ minWidth: 96 }}>
      <Typography variant="caption" color="text.secondary" display="block">
        {label}
      </Typography>
      <Typography
        sx={{ ...readoutSx, fontSize: 18 }}
        color={tone === 'error' ? 'error.main' : tone === 'success' ? 'success.main' : undefined}
      >
        {value}
      </Typography>
    </Box>
  );
  return hint ? (
    <Tooltip title={hint} arrow>
      <Box sx={{ cursor: 'help' }}>{body}</Box>
    </Tooltip>
  ) : (
    body
  );
}

/**
 * The operational numbers an operator otherwise reconstructs from logs: how
 * often we oversold, which channel it came from, whether a sync service is
 * getting slower, and whether the alerts we rely on are actually delivered.
 */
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

  return (
    <DashboardPanel title="عملیات ۲۴ ساعت اخیر">
      <Stack spacing={1.5}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <SpeedRounded fontSize="small" color="action" />
          <Typography sx={{ fontSize: 14.5, fontWeight: 800 }}>عملیات ۲۴ ساعت اخیر</Typography>
          {oversell > 0 ? (
            <Chip
              size="small"
              color="error"
              icon={<WarningAmberRounded />}
              label={`${fa(oversell)} oversell`}
            />
          ) : (
            <Chip size="small" color="success" variant="outlined" label="بدون oversell" />
          )}
        </Stack>

        <Stack direction="row" gap={2.5} flexWrap="wrap" useFlexGap>
          <Metric
            label="فروش بدون موجودی"
            value={fa(data?.oversellUnits ?? 0)}
            tone={oversell > 0 ? 'error' : 'success'}
            hint="مجموع واحدهایی که در ledger مارکت‌پلیس بدون موجودی پشتوانه فروخته شدند."
          />
          {(data?.shortfallByChannel ?? []).map((row) => (
            <Metric
              key={row.channel}
              label={`کسری ${CHANNEL_LABELS[row.channel] ?? row.channel}`}
              value={fa(row.units)}
              tone="error"
              hint={`${fa(row.events)} رویداد کسری در این کانال.`}
            />
          ))}
          {(data?.syncDurations ?? []).map((row) => (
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
        </Stack>

        {failedAlerts > 0 ? (
          <Alert
            severity="warning"
            sx={{ py: 0.25, alignItems: 'center' }}
            icon={<TrendingDownRounded />}
            action={
              <Button component={Link} href="/admin/bale" size="small" color="inherit">
                مشاهده گزارش بله
              </Button>
            }
          >
            {fa(failedAlerts)} هشدار ادمین ارسال نشده است؛ ممکن است هشدارهای موجودی به دست شما
            نرسیده باشد. جزئیات تلاش‌ها و خطای آخر را در گزارش بله ببینید.
          </Alert>
        ) : null}
      </Stack>
    </DashboardPanel>
  );
}
