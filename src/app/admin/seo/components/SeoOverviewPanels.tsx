'use client';

import { Chip, Grid, Paper, Stack, Typography } from '@mui/material';
import { ReactNode } from 'react';

export type GscDashboard = {
  configured: boolean;
  proxy?: {
    configured: boolean;
    supported: boolean;
    source?: string;
    protocol?: string;
    requiresExternalXray?: boolean;
    message?: string;
  };
  lastSyncedAt?: string;
  totals: { clicks: number; impressions: number; pages: number };
  indexing: { indexed: number; notIndexed: number; error: number; unknown: number };
  opportunities: Array<{
    slug: string;
    query: string;
    position: number;
    impressions: number;
    clicks: number;
  }>;
};

export type SeoDashboard = {
  totalEntities: number;
  averageScore: number;
  byType: Array<{ type: string; count: number; averageScore: number }>;
  distribution: { good: number; medium: number; poor: number };
  autoManaged: number;
  recentTasks: number;
  gsc?: GscDashboard | null;
};

const typeLabels: Record<string, string> = {
  product: 'محصول',
  category: 'دسته‌بندی',
  page: 'صفحه',
  blog: 'مقاله',
};
const fmt = new Intl.NumberFormat('fa-IR');

function StatCard({ label, value, hint }: { label: string; value: string; hint?: ReactNode }) {
  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h4" fontWeight={900}>
        {value}
      </Typography>
      {hint && (
        <Typography variant="caption" color="text.secondary">
          {hint}
        </Typography>
      )}
    </Paper>
  );
}

export function SeoOverviewPanels({ dashboard }: { dashboard: SeoDashboard }) {
  return (
    <>
      <Grid container spacing={2}>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard
            label="میانگین امتیاز سئو"
            value={`${fmt.format(dashboard.averageScore)} / ۱۰۰`}
          />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard
            label="کل صفحات پایش‌شده"
            value={fmt.format(dashboard.totalEntities)}
            hint={`${fmt.format(dashboard.autoManaged)} مورد مدیریت خودکار`}
          />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard
            label="وضعیت صفحات"
            value={`${fmt.format(dashboard.distribution.good)} خوب`}
            hint={`${fmt.format(dashboard.distribution.medium)} متوسط · ${fmt.format(dashboard.distribution.poor)} ضعیف`}
          />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard label="اقدامات ۷ روز اخیر" value={fmt.format(dashboard.recentTasks)} />
        </Grid>
      </Grid>
      <Paper sx={{ p: 2 }}>
        <Typography fontWeight={900} mb={1}>
          امتیاز به تفکیک نوع
        </Typography>
        <Stack direction="row" gap={1} flexWrap="wrap">
          {dashboard.byType.map((row) => (
            <Chip
              key={row.type}
              label={`${typeLabels[row.type] ?? row.type}: ${fmt.format(row.averageScore)}/۱۰۰ (${fmt.format(row.count)})`}
            />
          ))}
        </Stack>
      </Paper>
      {dashboard.gsc && <GscOverviewPanel gsc={dashboard.gsc} />}
    </>
  );
}

function GscOverviewPanel({ gsc }: { gsc: GscDashboard }) {
  const proxyLabel = !gsc.proxy?.configured
    ? 'بدون proxy اختصاصی'
    : gsc.proxy.supported
      ? `Proxy فعال (${gsc.proxy.protocol})`
      : gsc.proxy.requiresExternalXray
        ? 'کلید V2Ray وارد شده؛ نیازمند Xray محلی'
        : 'Proxy نامعتبر/پشتیبانی‌نشده';

  if (!gsc.configured) {
    return (
      <Paper sx={{ p: 2 }}>
        <Typography fontWeight={900} mb={0.5}>
          گوگل سرچ کنسول
        </Typography>
        <Typography variant="caption" color="text.secondary">
          هنوز متصل نشده. برای فعال‌سازی، credential سرویس‌اکانت را در تنظیمات سایت وارد کنید.
        </Typography>
        <Stack direction="row" spacing={1} mt={1} flexWrap="wrap" useFlexGap>
          <Chip
            size="small"
            color={gsc.proxy?.supported ? 'success' : gsc.proxy?.configured ? 'warning' : 'default'}
            label={proxyLabel}
          />
        </Stack>
      </Paper>
    );
  }

  return (
    <>
      <Grid container spacing={2}>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard label="کلیک (گوگل)" value={fmt.format(gsc.totals.clicks)} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard label="نمایش (گوگل)" value={fmt.format(gsc.totals.impressions)} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard
            label="ایندکس‌شده"
            value={fmt.format(gsc.indexing.indexed)}
            hint={`${fmt.format(gsc.indexing.notIndexed)} ایندکس‌نشده · ${fmt.format(gsc.indexing.error)} خطا`}
          />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard
            label="فرصت‌های رتبه"
            value={fmt.format(gsc.opportunities.length)}
            hint={proxyLabel}
          />
        </Grid>
      </Grid>
      {gsc.opportunities.length > 0 && (
        <Paper sx={{ p: 2 }}>
          <Typography fontWeight={900} mb={1}>
            فرصت‌های رشد سریع (نزدیک صفحه ۱)
          </Typography>
          <Stack gap={0.5}>
            {gsc.opportunities.slice(0, 10).map((o, i) => (
              <Typography key={`${o.slug}-${i}`} variant="body2">
                «{o.query}» — رتبه {fmt.format(Math.round(o.position))} ·{' '}
                {fmt.format(o.impressions)} نمایش · {o.slug}
              </Typography>
            ))}
          </Stack>
        </Paper>
      )}
    </>
  );
}
