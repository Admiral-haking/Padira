import Link from 'next/link';
import { Alert, Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';

import type { DashboardData } from '../dashboard-helpers';

type DashboardOperationalAlertsProps = {
  dashboard?: DashboardData;
  riskSweepRunning: boolean;
  onRunRiskSweep: () => void;
};

export function DashboardOperationalAlerts({
  dashboard,
  riskSweepRunning,
  onRunRiskSweep,
}: DashboardOperationalAlertsProps) {
  return (
    <>
      {dashboard?.inventoryRisk && dashboard.inventoryRisk.total > 0 ? (
        <Alert
          severity={dashboard.inventoryRisk.critical > 0 ? 'error' : 'warning'}
          sx={{ mb: 3, borderRadius: 3, alignItems: 'center' }}
          action={
            <Stack direction="row" spacing={0.5} alignItems="center">
              <Button
                color="inherit"
                size="small"
                disabled={riskSweepRunning}
                onClick={onRunRiskSweep}
              >
                {riskSweepRunning ? 'در حال بررسی…' : 'اجرای بررسی'}
              </Button>
              <Button component={Link} href="/admin/inventory-risk" color="inherit" size="small">
                بررسی
              </Button>
            </Stack>
          }
        >
          {dashboard.inventoryRisk.critical > 0
            ? `${dashboard.inventoryRisk.critical.toLocaleString('fa-IR')} ریسک بحرانی موجودی فعال است.`
            : `${dashboard.inventoryRisk.warning.toLocaleString('fa-IR')} هشدار موجودی فعال است.`}
        </Alert>
      ) : null}

      {dashboard?.sla && dashboard.sla.breachedTotal > 0 ? (
        <Paper
          elevation={0}
          sx={{
            mb: 3,
            p: { xs: 2, md: 2.5 },
            borderRadius: 3,
            border: '1px solid rgba(var(--mui-palette-error-mainChannel) / 0.25)',
            bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.055)',
          }}
        >
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1.25}
            alignItems={{ xs: 'stretch', md: 'center' }}
            justifyContent="space-between"
          >
            <Box>
              <Typography variant="subtitle1" fontWeight={900}>
                هشدار SLA عملیات
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {dashboard.sla.breachedTotal.toLocaleString('fa-IR')} مورد از زمان مجاز عبور کرده و
                نیاز به پیگیری دارد.
              </Typography>
            </Box>
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Chip
                color={dashboard.sla.paidNotStarted ? 'error' : 'default'}
                label={'شروع‌نشده: ' + dashboard.sla.paidNotStarted.toLocaleString('fa-IR')}
                sx={{ borderRadius: 1 }}
              />
              <Chip
                color={dashboard.sla.preparationOverdue ? 'warning' : 'default'}
                label={
                  'آماده‌سازی دیرکرد: ' + dashboard.sla.preparationOverdue.toLocaleString('fa-IR')
                }
                sx={{ borderRadius: 1 }}
              />
              <Chip
                color={dashboard.sla.shippingOverdue ? 'warning' : 'default'}
                label={
                  'ارسال/تحویل دیرکرد: ' + dashboard.sla.shippingOverdue.toLocaleString('fa-IR')
                }
                sx={{ borderRadius: 1 }}
              />
              <Chip
                color={dashboard.sla.pendingPaymentOverdue ? 'info' : 'default'}
                label={
                  'پرداخت معلق قدیمی: ' +
                  dashboard.sla.pendingPaymentOverdue.toLocaleString('fa-IR')
                }
                sx={{ borderRadius: 1 }}
              />
              <Button component={Link} href="/admin/orders" color="error" variant="outlined">
                پیگیری سفارش‌ها
              </Button>
            </Stack>
          </Stack>
        </Paper>
      ) : null}

      {dashboard?.holoo && (dashboard.holoo.pendingTotal > 0 || !dashboard.holoo.enabled) ? (
        <Paper
          elevation={0}
          sx={{
            mb: 3,
            p: { xs: 2, md: 2.5 },
            borderRadius: 3,
            border: '1px solid rgba(var(--mui-palette-warning-mainChannel) / 0.28)',
            bgcolor: 'rgba(var(--mui-palette-warning-mainChannel) / 0.06)',
          }}
        >
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1.25}
            alignItems={{ xs: 'stretch', md: 'center' }}
            justifyContent="space-between"
          >
            <Box>
              <Typography variant="subtitle1" fontWeight={900}>
                وضعیت ثبت فاکتور در هلو
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {dashboard.holoo.enabled
                  ? dashboard.holoo.pendingTotal.toLocaleString('fa-IR') +
                    ' سند قابل ارسال هنوز نشان ثبت هلو ندارد.'
                  : 'ثبت خودکار فاکتور در هلو غیرفعال است.'}
              </Typography>
              {dashboard.holoo.enabled && dashboard.holoo.deferredTotal > 0 ? (
                <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                  {dashboard.holoo.deferredTotal.toLocaleString('fa-IR')} سند هم فعلاً طبق سیاست
                  retry هلو defer شده‌اند و بعداً دوباره بررسی می‌شوند.
                </Typography>
              ) : null}
            </Box>
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Chip
                color={dashboard.holoo.pendingInvoices ? 'warning' : 'default'}
                label={'فروش سایت: ' + dashboard.holoo.pendingInvoices.toLocaleString('fa-IR')}
                sx={{ borderRadius: 1 }}
              />
              <Chip
                color={dashboard.holoo.pendingTrackers ? 'warning' : 'default'}
                label={'مارکت‌پلیس: ' + dashboard.holoo.pendingTrackers.toLocaleString('fa-IR')}
                sx={{ borderRadius: 1 }}
              />
              <Chip
                color={dashboard.holoo.pendingReturns ? 'warning' : 'default'}
                label={'برگشتی: ' + dashboard.holoo.pendingReturns.toLocaleString('fa-IR')}
                sx={{ borderRadius: 1 }}
              />
              <Button
                component={Link}
                href="/admin/holoo?tab=store-invoices"
                color="warning"
                variant="outlined"
              >
                بررسی هلو
              </Button>
            </Stack>
          </Stack>
        </Paper>
      ) : null}
    </>
  );
}
