import { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import {
  CodeRounded,
  RefreshRounded,
  ScheduleRounded,
  WarningAmberRounded,
} from '@mui/icons-material';

import {
  colorAlpha,
  colorVar,
  formatDate,
  formatDuration,
  formatSyncJobResult,
  getSyncTypeLabel,
  numberFormatter,
  syncStatusMeta,
  type SyncJobItem,
} from '../marketplace-health-helpers';

function SyncJobError({ error }: { error: string }) {
  const benign = error === 'sync_job_requeued_after_stale_lock';
  const abandoned = error === 'sync_job_abandoned_after_repeated_interruptions';
  const text = benign
    ? 'اجرای قبلی ناتمام ماند و دوباره به صف رفت (عادی)'
    : abandoned
      ? 'این job بارها وسط اجرا قطع شده و دیگر خودکار ادامه نمی‌یابد؛ وضعیت worker/deploy را بررسی کنید'
      : error;

  return (
    <Stack direction="row" spacing={0.75} alignItems="center">
      <WarningAmberRounded
        sx={{
          color:
            benign && !abandoned ? 'var(--mui-palette-info-main)' : 'var(--mui-palette-error-main)',
          fontSize: 17,
        }}
      />
      <Typography variant="caption" color={benign && !abandoned ? 'info.main' : 'error.main'}>
        {text}
      </Typography>
    </Stack>
  );
}

export default function SyncJobCard({
  job,
  onRetry,
}: {
  job: SyncJobItem;
  onRetry: (jobId: string) => void;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const meta = syncStatusMeta[job.status];
  const resultText = formatSyncJobResult(job);

  return (
    <Paper
      elevation={0}
      sx={{
        p: 1.5,
        borderRadius: 1,
        border: '1px solid',
        borderColor: colorAlpha(meta.colorKey, 0.2),
        bgcolor: 'rgba(var(--mui-palette-background-paperChannel) / 0.76)',
      }}
    >
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={1.25}>
        <Stack spacing={0.5}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <Typography variant="subtitle2" fontWeight={900}>
              {getSyncTypeLabel(job.type)}
            </Typography>
            <Chip
              size="small"
              label={meta.label}
              sx={{
                height: 24,
                color: colorVar(meta.colorKey),
                bgcolor: colorAlpha(meta.colorKey, 0.12),
                border: '1px solid',
                borderColor: colorAlpha(meta.colorKey, 0.24),
                fontWeight: 800,
              }}
            />
            <Typography variant="caption" color="text.secondary">
              تلاش {numberFormatter.format(job.attempts)} از{' '}
              {numberFormatter.format(job.maxAttempts)}
            </Typography>
            {job.interruptions && job.interruptions > 0 ? (
              <Chip
                size="small"
                variant="outlined"
                color="warning"
                sx={{ height: 20 }}
                label={`${numberFormatter.format(job.interruptions)} وقفه`}
              />
            ) : null}
            {typeof job.durationMs === 'number' && job.durationMs > 0 ? (
              <Chip
                size="small"
                variant="outlined"
                label={`⏱ ${formatDuration(job.durationMs)}`}
                sx={{ height: 20 }}
              />
            ) : null}
          </Stack>

          {resultText ? (
            <Typography variant="caption" color="text.secondary">
              {resultText}
            </Typography>
          ) : null}
          {job.lastError ? <SyncJobError error={job.lastError} /> : null}
        </Stack>
        <Stack direction="row" spacing={0.75} alignItems="center" color="text.secondary">
          <ScheduleRounded sx={{ fontSize: 17 }} />
          <Typography variant="caption">اجرای بعدی: {formatDate(job.runAfter)}</Typography>
          <Button
            size="small"
            variant="outlined"
            startIcon={<CodeRounded />}
            onClick={() => setDetailsOpen(true)}
            sx={{ borderRadius: 1.5, fontWeight: 800, whiteSpace: 'nowrap' }}
          >
            جزئیات کامل
          </Button>
          {['failed', 'partial', 'pending_reconciliation'].includes(job.status) ? (
            <Button
              size="small"
              variant="contained"
              color="warning"
              startIcon={<RefreshRounded />}
              onClick={() => onRetry(job.id)}
            >
              {job.status === 'pending_reconciliation' ? 'بررسی و تطبیق مجدد' : 'تلاش دوباره'}
            </Button>
          ) : null}
        </Stack>
      </Stack>
      <Dialog open={detailsOpen} onClose={() => setDetailsOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>جزئیات کامل job</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ py: 1 }}>
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Chip label={getSyncTypeLabel(job.type)} />
              <Chip label={meta.label} color={meta.colorKey} />
              <Chip label={`تلاش ${job.attempts} از ${job.maxAttempts}`} variant="outlined" />
            </Stack>
            <Typography variant="body2" color="text.secondary">
              شناسه: {job.id}
              {job.dedupeKey ? ` | کلید یکتا: ${job.dedupeKey}` : ''}
            </Typography>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
              {[
                ['ساخته‌شدن', formatDate(job.createdAt)],
                ['به‌روزرسانی', formatDate(job.updatedAt)],
                ['شروع اجرا', formatDate(job.startedAt)],
                ['پایان اجرا', formatDate(job.finishedAt)],
              ].map(([label, value]) => (
                <Paper
                  key={label}
                  elevation={0}
                  sx={{ p: 1, flex: 1, border: 1, borderColor: 'divider' }}
                >
                  <Typography variant="caption" color="text.secondary">
                    {label}
                  </Typography>
                  <Typography variant="body2" fontWeight={800}>
                    {value}
                  </Typography>
                </Paper>
              ))}
            </Stack>
            {job.lastError ? <SyncJobError error={job.lastError} /> : null}
            {(
              [
                ['Payload / ورودی job', job.payload],
                ['Result / نتیجه اجرا', job.result],
              ] as Array<[string, unknown]>
            ).map(([label, value]) => (
              <Box key={label}>
                <Typography variant="subtitle2" fontWeight={900} sx={{ mb: 0.75 }}>
                  {label}
                </Typography>
                <Paper
                  elevation={0}
                  sx={{
                    p: 1.5,
                    maxHeight: 320,
                    overflow: 'auto',
                    bgcolor: 'rgba(var(--mui-palette-text-primaryChannel) / 0.06)',
                  }}
                >
                  <Typography
                    component="pre"
                    dir="ltr"
                    variant="caption"
                    sx={{ m: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                  >
                    {JSON.stringify(value ?? {}, null, 2)}
                  </Typography>
                </Paper>
              </Box>
            ))}
            <Box>
              <Typography variant="subtitle2" fontWeight={900} sx={{ mb: 0.75 }}>
                اطلاعات کامل job
              </Typography>
              <Paper
                elevation={0}
                sx={{
                  p: 1.5,
                  maxHeight: 360,
                  overflow: 'auto',
                  bgcolor: 'rgba(var(--mui-palette-text-primaryChannel) / 0.06)',
                }}
              >
                <Typography
                  component="pre"
                  dir="ltr"
                  variant="caption"
                  sx={{ m: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                >
                  {JSON.stringify(job, null, 2)}
                </Typography>
              </Paper>
            </Box>
          </Stack>
        </DialogContent>
      </Dialog>
    </Paper>
  );
}
