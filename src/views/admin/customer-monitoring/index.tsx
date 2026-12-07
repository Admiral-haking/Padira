'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import QueryStatsRounded from '@mui/icons-material/QueryStatsRounded';
import { requestJson } from '@/utils/axios-request';
import { RecentSessionsTable, type RecentCustomerSession } from './recent-sessions-table';

type MonitoringResponse = {
  data: {
    rangeDays: number;
    stats: {
      pageviews: number;
      sessions: number;
      visitors: number;
      knownUsers: number;
      avgDurationLabel: string;
    };
    topSources: Array<{ source: string; pageviews: number; sessions: number }>;
    topPages: Array<{ path: string; pageviews: number; avgDurationLabel: string }>;
    recentSessions: RecentCustomerSession[];
    daily: Array<{ date: string; pageviews: number; sessions: number }>;
  };
};

const numberFormatter = new Intl.NumberFormat('fa-IR');
function formatNumber(value: number) {
  return numberFormatter.format(value || 0);
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h5" fontWeight={900} sx={{ mt: 0.75 }}>
        {value}
      </Typography>
    </Paper>
  );
}

export default function CustomerMonitoringView() {
  const [days, setDays] = useState(7);
  const [data, setData] = useState<MonitoringResponse['data'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const json = await requestJson<MonitoringResponse>(
        `/api/admin/customer-monitoring?days=${days}`,
        {
          cache: 'no-store',
        },
      );
      if (json.error) throw new Error(json.error);
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت داده مانیتورینگ');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [days]);

  const maxDailyPageviews = useMemo(
    () => Math.max(1, ...(data?.daily.map((item) => item.pageviews) ?? [1])),
    [data],
  );

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Stack spacing={3}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          alignItems={{ xs: 'stretch', md: 'center' }}
          justifyContent="space-between"
          spacing={2}
        >
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <QueryStatsRounded color="primary" />
            <Box>
              <Typography variant="h4" fontWeight={900}>
                مانیتورینگ مشتریان
              </Typography>
              <Typography variant="body2" color="text.secondary">
                مسیر ورود، منبع معرفی، صفحات بازدید شده و مدت حضور کاربران سایت.
              </Typography>
            </Box>
          </Stack>
          <Stack direction="row" spacing={1}>
            <TextField
              select
              size="small"
              label="بازه"
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
              sx={{ width: 140 }}
            >
              <MenuItem value={1}>امروز</MenuItem>
              <MenuItem value={7}>۷ روز</MenuItem>
              <MenuItem value={30}>۳۰ روز</MenuItem>
              <MenuItem value={90}>۹۰ روز</MenuItem>
            </TextField>
            <Button variant="outlined" startIcon={<RefreshRounded />} onClick={load}>
              تازه سازی
            </Button>
          </Stack>
        </Stack>

        {loading ? <LinearProgress /> : null}
        {error ? <Alert severity="error">{error}</Alert> : null}

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6, md: 2.4 }}>
            <StatCard label="بازدید صفحه" value={formatNumber(data?.stats.pageviews ?? 0)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 2.4 }}>
            <StatCard label="سشن" value={formatNumber(data?.stats.sessions ?? 0)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 2.4 }}>
            <StatCard label="بازدیدکننده" value={formatNumber(data?.stats.visitors ?? 0)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 2.4 }}>
            <StatCard label="کاربر شناخته شده" value={formatNumber(data?.stats.knownUsers ?? 0)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 2.4 }}>
            <StatCard label="میانگین حضور" value={data?.stats.avgDurationLabel ?? '0s'} />
          </Grid>
        </Grid>

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
              <Typography variant="h6" fontWeight={850}>
                منابع ورود
              </Typography>
              <Stack divider={<Divider />} sx={{ mt: 1 }}>
                {(data?.topSources ?? []).map((item) => (
                  <Stack
                    key={item.source}
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ py: 1 }}
                  >
                    <Typography dir="ltr">{item.source}</Typography>
                    <Chip
                      size="small"
                      label={`${formatNumber(item.pageviews)} بازدید / ${formatNumber(item.sessions)} سشن`}
                    />
                  </Stack>
                ))}
              </Stack>
            </Paper>
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
              <Typography variant="h6" fontWeight={850}>
                صفحات پربازدید
              </Typography>
              <Stack divider={<Divider />} sx={{ mt: 1 }}>
                {(data?.topPages ?? []).map((item) => (
                  <Stack key={item.path} spacing={0.5} sx={{ py: 1 }}>
                    <Stack direction="row" justifyContent="space-between" gap={1}>
                      <Typography dir="ltr" noWrap>
                        {item.path}
                      </Typography>
                      <Typography variant="body2" fontWeight={800}>
                        {formatNumber(item.pageviews)}
                      </Typography>
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      میانگین حضور: {item.avgDurationLabel}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Paper>
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: '100%' }}>
              <Typography variant="h6" fontWeight={850}>
                روند روزانه
              </Typography>
              <Stack spacing={1.1} sx={{ mt: 1 }}>
                {(data?.daily ?? []).map((item) => (
                  <Box key={item.date}>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="caption">{item.date}</Typography>
                      <Typography variant="caption">
                        {formatNumber(item.pageviews)} بازدید
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={(item.pageviews / maxDailyPageviews) * 100}
                      sx={{ mt: 0.5, height: 7, borderRadius: 1 }}
                    />
                  </Box>
                ))}
              </Stack>
            </Paper>
          </Grid>
        </Grid>

        <RecentSessionsTable sessions={data?.recentSessions ?? []} />
      </Stack>
    </Box>
  );
}
