'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useState } from 'react';
import { Box, Button, Chip, Divider, Grid, Paper, Stack, Typography } from '@mui/material';
import {
  DownloadRounded,
  InsightsRounded,
  NotificationsActiveRounded,
  TuneRounded,
} from '@mui/icons-material';
import { useWmsFeedback } from './wms-context';

type Alerts = {
  counts: { lowStock: number; expiring: number; overCapacity: number; staleHolds: number };
} | null;
type Suggestions = {
  slotting: Array<{ variantId: string; shipped: number }>;
  fastMovers: Array<{ variantId: string; shipped: number }>;
} | null;

export default function WmsToolsPanel() {
  const { notify } = useWmsFeedback();
  const [alerts, setAlerts] = useState<Alerts>(null);
  const [suggestions, setSuggestions] = useState<Suggestions>(null);
  const [reconciling, setReconciling] = useState(false);

  useEffect(() => {
    axiosRequest('/api/admin/wms/alerts', { credentials: 'include' })
      .then((r) => r.json())
      .then(setAlerts)
      .catch(() => undefined);
    axiosRequest('/api/admin/wms/suggestions', { credentials: 'include' })
      .then((r) => r.json())
      .then(setSuggestions)
      .catch(() => undefined);
  }, []);

  async function runReconcile() {
    setReconciling(true);
    try {
      const res = await axiosRequest('/api/admin/wms/reconcile', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'خطا در آشتی موجودی');
      notify(
        `گزارش آشتی: ${data.discrepancies?.length ?? 0} مغایرت شناسایی شد؛ اصلاح خودکار تا اتصال سفارش به WMS مسدود است.`,
        'warning',
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : 'خطا در آشتی موجودی', 'error');
    } finally {
      setReconciling(false);
    }
  }

  return (
    <Stack spacing={3}>
      <Paper sx={{ p: 2 }}>
        <Stack direction="row" spacing={1.5} alignItems="center" mb={1.5}>
          <NotificationsActiveRounded color="warning" />
          <Typography variant="h6" fontWeight={900}>
            هشدارهای انبار
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
          <Chip color="warning" label={`کمبود موجودی: ${alerts?.counts.lowStock ?? 0}`} />
          <Chip color="error" label={`نزدیک انقضا: ${alerts?.counts.expiring ?? 0}`} />
          <Chip
            color="error"
            variant="outlined"
            label={`فراتر از ظرفیت: ${alerts?.counts.overCapacity ?? 0}`}
          />
          <Chip
            color="warning"
            variant="outlined"
            label={`رزرو بلاتکلیف: ${alerts?.counts.staleHolds ?? 0}`}
          />
        </Stack>
        {(alerts?.counts.staleHolds ?? 0) > 0 ? (
          <Typography variant="body2" color="text.secondary" mt={1.5}>
            این تعداد رزرو بیش از ۳ روز باز مانده‌اند: کالا در انبار نگه داشته شده ولی سفارشش نه
            ارسال شده و نه لغو. وضعیت سفارش‌های مربوطه را بررسی کنید تا موجودی آزاد شود.
          </Typography>
        ) : null}
      </Paper>

      <Paper sx={{ p: 2 }}>
        <Stack direction="row" spacing={1.5} alignItems="center" mb={1.5}>
          <InsightsRounded color="primary" />
          <Typography variant="h6" fontWeight={900}>
            پیشنهاد چیدمان و تأمین مجدد
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {suggestions
            ? `${suggestions.slotting.length} کالای پرگردش خارج از زون FAST شناسایی شد.`
            : 'در حال تحلیل...'}
        </Typography>
        {suggestions?.slotting.slice(0, 6).map((s) => (
          <Box key={s.variantId} sx={{ mt: 0.5 }}>
            <Typography variant="caption" color="text.secondary">
              واریانت {s.variantId} — خروج {s.shipped} عدد در ۳۰ روز؛ پیشنهاد انتقال به زون FAST.
            </Typography>
          </Box>
        ))}
      </Paper>

      <Paper sx={{ p: 2 }}>
        <Stack direction="row" spacing={1.5} alignItems="center" mb={1.5}>
          <TuneRounded color="primary" />
          <Typography variant="h6" fontWeight={900}>
            ابزارها و خروجی‌ها
          </Typography>
        </Stack>
        <Grid container spacing={1.5}>
          {(['inventory', 'balances', 'movements'] as const).map((kind) => (
            <Grid key={kind} size={{ xs: 12, sm: 4 }}>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<DownloadRounded />}
                href={`/api/admin/wms/export?kind=${kind}`}
                component="a"
              >
                {kind === 'inventory'
                  ? 'خروجی موجودی'
                  : kind === 'balances'
                    ? 'خروجی موجودی مکانی'
                    : 'خروجی حرکات'}
              </Button>
            </Grid>
          ))}
        </Grid>
        <Divider sx={{ my: 2 }} />
        <Button variant="contained" color="warning" onClick={runReconcile} disabled={reconciling}>
          گزارش مغایرت موجودی (بدون اصلاح خودکار)
        </Button>
      </Paper>
    </Stack>
  );
}
