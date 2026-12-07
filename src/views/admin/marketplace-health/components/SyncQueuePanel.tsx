import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { PlayArrowRounded, SyncRounded } from '@mui/icons-material';

import {
  colorAlpha,
  numberFormatter,
  syncStatusMeta,
  type SyncJobsResponse,
} from '../marketplace-health-helpers';
import MetricPill from './MetricPill';
import SyncJobCard from './SyncJobCard';
import { getSyncQueueAlerts } from './sync-queue-alerts';

export default function SyncQueuePanel({
  data,
  isLoading,
  isRunning,
  onRun,
  onRetry,
}: {
  data?: SyncJobsResponse['data'];
  isLoading: boolean;
  isRunning: boolean;
  onRun: () => void;
  onRetry: (jobId: string) => void;
}) {
  const jobs = data?.jobs ?? [];
  const counts = data?.counts ?? {};
  const waitingCount = Number(counts.queued ?? 0) + Number(counts.running ?? 0);
  const alerts = getSyncQueueAlerts(data);

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 2, md: 2.75 },
        borderRadius: 1,
        border: '1px solid',
        borderColor: colorAlpha('info', 0.24),
        bgcolor: 'background.paper',
        overflow: 'hidden',
      }}
    >
      <Stack spacing={2.25}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: 1,
                display: 'grid',
                placeItems: 'center',
                color: 'var(--mui-palette-info-main)',
                bgcolor: colorAlpha('info', 0.13),
                boxShadow: `inset 0 0 0 1px ${colorAlpha('info', 0.2)}`,
              }}
            >
              <SyncRounded />
            </Box>
            <Box>
              <Typography variant="h6" fontWeight={950}>
                صف هوشمند همگام‌سازی
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.9 }}>
                سفارش‌ها و موجودی‌ها به‌جای اجرای شکننده، وارد صف می‌شوند و در صورت خطا با فاصله‌ی
                زمانی دوباره تلاش می‌کنند.
              </Typography>
            </Box>
          </Stack>
          <Button
            variant="contained"
            startIcon={
              isRunning ? <CircularProgress size={16} color="inherit" /> : <PlayArrowRounded />
            }
            onClick={onRun}
            disabled={isRunning}
            sx={{
              alignSelf: { xs: 'stretch', md: 'center' },
              borderRadius: 1,
              fontWeight: 900,
              px: 2.25,
              bgcolor: 'var(--mui-palette-grey-900)',
              color: 'common.white',
              '&:hover': { bgcolor: 'var(--mui-palette-grey-800)' },
            }}
          >
            اجرای jobهای آماده
          </Button>
        </Stack>

        {isLoading ? <LinearProgress /> : null}

        {alerts.length ? (
          <Stack spacing={0.75}>
            {alerts.map((alert, index) => (
              <Alert key={index} severity={alert.severity} variant="outlined" sx={{ py: 0.25 }}>
                {alert.text}
              </Alert>
            ))}
          </Stack>
        ) : (
          <Alert severity="success" variant="outlined" sx={{ py: 0.25 }}>
            وضعیت صف سالم است — موردی برای توجه نیست.
          </Alert>
        )}

        <Grid container spacing={1.25}>
          {(
            [
              'queued',
              'running',
              'partial',
              'pending_reconciliation',
              'timeout_unknown',
              'failed',
              'succeeded',
            ] as const
          ).map((status) => {
            const meta = syncStatusMeta[status];
            return (
              <Grid key={status} size={{ xs: 6, md: 3 }}>
                <MetricPill
                  label={meta.label}
                  value={Number(counts[status] ?? 0)}
                  tone={
                    status === 'failed'
                      ? 'danger'
                      : status === 'running' ||
                          status === 'partial' ||
                          status === 'pending_reconciliation' ||
                          status === 'timeout_unknown'
                        ? 'warning'
                        : 'default'
                  }
                />
              </Grid>
            );
          })}
        </Grid>

        <Stack spacing={1}>
          {jobs.length ? (
            jobs.slice(0, 6).map((job) => <SyncJobCard key={job.id} job={job} onRetry={onRetry} />)
          ) : (
            <Paper
              elevation={0}
              sx={{
                p: 2,
                borderRadius: 1,
                border: '1px dashed',
                borderColor: 'rgba(var(--mui-palette-text-primaryChannel) / 0.18)',
                bgcolor: 'rgba(var(--mui-palette-background-paperChannel) / 0.52)',
              }}
            >
              <Typography variant="body2" color="text.secondary">
                هنوز job همگام‌سازی ثبت نشده؛ بعد از اولین دریافت سفارش یا به‌روزرسانی موجودی، اینجا
                تاریخچه و وضعیت تلاش‌ها دیده می‌شود.
              </Typography>
            </Paper>
          )}
        </Stack>

        {waitingCount ? (
          <Alert severity="info" sx={{ borderRadius: 1 }}>
            {numberFormatter.format(waitingCount)} job در صف یا در حال اجراست؛ اگر سرویس مقصد کند
            باشد، اجرای بعدی خودکار با backoff انجام می‌شود.
          </Alert>
        ) : null}
      </Stack>
    </Paper>
  );
}
