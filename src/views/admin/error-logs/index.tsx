'use client';
import { useErrorLogsViewController } from './index.error-logs-view-controller';
import { renderErrorLogsView } from './index.error-logs-view-view';

import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Pagination,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  BugReportRounded,
  CheckCircleRounded,
  DeleteSweepRounded,
  ErrorRounded,
  RefreshRounded,
  ReportProblemRounded,
  VisibilityRounded,
} from '@mui/icons-material';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { PageJumper } from '@/components/search/pagination';
import useRequestCache from '@/hooks/use-request-cache';
import { toast } from 'sonner';
import LogJsonPanel, { CopyValueButton } from '@/views/admin/components/LogJsonPanel';

import type { ErrorLogItem, PaletteColorKey } from './error-logs-types';
import {
  numberFormatter,
  colorVar,
  colorAlpha,
  levelMeta,
  logLifecycleMeta,
  categoryLabels,
  fetcher,
  formatDate,
  buildUrl,
  errorImpactText,
  humanFailureExplanation,
  formatDiagnosticValue,
  metadataEntries,
  sourceExplanation,
  statusCodeExplanation,
} from './error-logs-helpers';

export function StatCard({
  title,
  value,
  colorKey,
  icon,
}: {
  title: string;
  value: number;
  colorKey: PaletteColorKey;
  icon: ReactNode;
}) {
  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        borderRadius: 3,
        border: '1px solid',
        borderColor: colorAlpha(colorKey, 0.22),
        bgcolor: colorAlpha(colorKey, 0.08),
        transition: 'transform 0.2s ease, box-shadow 0.2s ease',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: `0 10px 22px ${colorAlpha(colorKey, 0.18)}`,
        },
      }}
    >
      <Stack direction="row" spacing={1.25} alignItems="center">
        <Box
          sx={{
            width: 42,
            height: 42,
            display: 'grid',
            placeItems: 'center',
            borderRadius: 2,
            color: colorVar(colorKey),
            bgcolor: colorAlpha(colorKey, 0.14),
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">
            {title}
          </Typography>
          <Typography variant="h6" fontWeight={900}>
            {numberFormatter.format(value)}
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
}

/** Tiny dependency-free 7-day bar chart: total logs (grey) + errors (red) per day. */
export function WeeklyTrendChart({
  daily,
}: {
  daily: Array<{ date: string; total: number; error: number }>;
}) {
  const max = Math.max(1, ...daily.map((d) => d.total));
  const dayFmt = new Intl.DateTimeFormat('fa-IR', { weekday: 'short' });

  return (
    <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider' }}>
      <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
        روند خطاها در ۷ روز اخیر
      </Typography>
      <Stack
        direction="row"
        alignItems="flex-end"
        justifyContent="space-between"
        gap={1}
        sx={{ height: 120 }}
      >
        {daily.map((d) => {
          const totalH = Math.round((d.total / max) * 96);
          const errorH = Math.round((d.error / max) * 96);
          const label = (() => {
            try {
              return dayFmt.format(new Date(`${d.date}T00:00:00`));
            } catch {
              return d.date.slice(5);
            }
          })();
          return (
            <Tooltip key={d.date} title={`${d.date} — کل: ${d.total} | خطا: ${d.error}`}>
              <Stack alignItems="center" gap={0.5} sx={{ flex: 1, minWidth: 0 }}>
                <Box
                  sx={{
                    position: 'relative',
                    width: '100%',
                    maxWidth: 26,
                    height: 96,
                    display: 'flex',
                    alignItems: 'flex-end',
                  }}
                >
                  <Box
                    sx={{
                      position: 'absolute',
                      bottom: 0,
                      width: '100%',
                      height: Math.max(totalH, 2),
                      bgcolor: 'action.selected',
                      borderRadius: 1,
                    }}
                  />
                  <Box
                    sx={{
                      position: 'absolute',
                      bottom: 0,
                      width: '100%',
                      height: errorH,
                      bgcolor: 'error.main',
                      borderRadius: 1,
                    }}
                  />
                </Box>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {label}
                </Typography>
              </Stack>
            </Tooltip>
          );
        })}
      </Stack>
      <Stack direction="row" gap={2} sx={{ mt: 1 }} justifyContent="center">
        <Stack direction="row" gap={0.5} alignItems="center">
          <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: 'action.selected' }} />
          <Typography variant="caption" color="text.secondary">
            کل لاگ‌ها
          </Typography>
        </Stack>
        <Stack direction="row" gap={0.5} alignItems="center">
          <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: 'error.main' }} />
          <Typography variant="caption" color="text.secondary">
            خطاها
          </Typography>
        </Stack>
      </Stack>
    </Paper>
  );
}

export function DetailDialog({
  item,
  onClose,
  onRetry,
}: {
  item: ErrorLogItem | null;
  onClose: () => void;
  onRetry?: (item: ErrorLogItem) => void;
}) {
  const details = item ? metadataEntries(item) : [];
  const lifecycle = item ? logLifecycleMeta(item) : null;
  const metadata =
    item && item.metadata && typeof item.metadata === 'object'
      ? (item.metadata as Record<string, unknown>)
      : undefined;
  const responseJson = metadata?.response ?? metadata?.responseBody ?? metadata?.upstreamResponse;
  const requestJson =
    metadata?.request ?? metadata?.requestBody ?? metadata?.body ?? metadata?.payload;

  return (
    <Dialog open={Boolean(item)} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{lifecycle?.actionable ? 'جزئیات خطا' : 'جزئیات ثبت سیستم'}</DialogTitle>
      <DialogContent>
        {item ? (
          <Stack spacing={2} sx={{ py: 1 }}>
            <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
              <Chip label={levelMeta[item.level].label} color={levelMeta[item.level].color} />
              <Chip label={categoryLabels[item.category]} variant="outlined" />
              {item.statusCode ? (
                <Chip label={`HTTP ${item.statusCode}`} variant="outlined" />
              ) : null}
              {lifecycle ? <Chip label={lifecycle.label} color={lifecycle.color} /> : null}
              {onRetry &&
              item &&
              item.metadata &&
              typeof item.metadata === 'object' &&
              Boolean(
                (item.metadata as Record<string, unknown>).jobId ??
                (item.metadata as Record<string, unknown>).standaloneJobId ??
                (item.metadata as Record<string, unknown>).syncJobId,
              ) ? (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<RefreshRounded />}
                  onClick={() => onRetry(item)}
                >
                  retry job
                </Button>
              ) : null}
            </Stack>
            <Paper
              elevation={0}
              sx={{
                p: 1.5,
                borderRadius: 2,
                border: 1,
                borderColor: 'divider',
                bgcolor: 'background.default',
              }}
            >
              <Typography variant="subtitle2" fontWeight={900}>
                توضیح انسانی
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.75, lineHeight: 1.9 }}>
                {sourceExplanation(item)}
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.75, lineHeight: 1.9 }}>
                {errorImpactText(item)}
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.75, lineHeight: 1.9 }}>
                {humanFailureExplanation(item)}
              </Typography>
            </Paper>

            <Grid container spacing={1}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Paper
                  elevation={0}
                  sx={{ p: 1.25, borderRadius: 2, border: 1, borderColor: 'divider' }}
                >
                  <Typography variant="caption" color="text.secondary">
                    منبع فنی
                  </Typography>
                  <Typography
                    variant="body2"
                    fontWeight={900}
                    dir="ltr"
                    sx={{ wordBreak: 'break-word' }}
                  >
                    {item.source}
                  </Typography>
                </Paper>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Paper
                  elevation={0}
                  sx={{ p: 1.25, borderRadius: 2, border: 1, borderColor: 'divider' }}
                >
                  <Typography variant="caption" color="text.secondary">
                    Fingerprint
                  </Typography>
                  <Typography
                    variant="body2"
                    fontWeight={900}
                    dir="ltr"
                    sx={{ wordBreak: 'break-word' }}
                  >
                    {item.fingerprint || 'ثبت نشده'}
                  </Typography>
                </Paper>
              </Grid>
              {item.route ? (
                <Grid size={{ xs: 12 }}>
                  <Paper
                    elevation={0}
                    sx={{ p: 1.25, borderRadius: 2, border: 1, borderColor: 'divider' }}
                  >
                    <Typography variant="caption" color="text.secondary">
                      مسیر درگیر
                    </Typography>
                    <Typography variant="body2" dir="ltr" sx={{ wordBreak: 'break-word' }}>
                      {item.method ? `${item.method} ` : ''}
                      {item.route}
                    </Typography>
                  </Paper>
                </Grid>
              ) : null}
            </Grid>

            {item.requestId || item.sessionId || item.ip || item.userAgent ? (
              <Paper
                elevation={0}
                sx={{ p: 1.5, borderRadius: 2, border: 1, borderColor: 'divider' }}
              >
                <Typography variant="subtitle2" fontWeight={900} sx={{ mb: 1 }}>
                  ردیابی درخواست
                </Typography>
                <Grid container spacing={1}>
                  {(
                    [
                      ['Request ID', item.requestId],
                      ['Session ID', item.sessionId],
                      ['IP', item.ip],
                      ['User-Agent', item.userAgent],
                    ] as Array<[string, string | undefined]>
                  ).map(([label, value]) =>
                    value ? (
                      <Grid key={label} size={{ xs: 12, md: 6 }}>
                        <Typography variant="caption" color="text.secondary">
                          {label}
                        </Typography>
                        <Typography variant="body2" dir="ltr" sx={{ wordBreak: 'break-word' }}>
                          {value}
                        </Typography>
                      </Grid>
                    ) : null,
                  )}
                </Grid>
              </Paper>
            ) : null}

            <Box>
              <Typography variant="caption" color="text.secondary">
                پیام اصلی خطا
              </Typography>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                {item.message}
              </Typography>
            </Box>

            {responseJson !== undefined || requestJson !== undefined ? (
              <Box>
                <Typography variant="subtitle2" fontWeight={900} sx={{ mb: 1 }}>
                  تبادل JSON با مارکت‌پلیس
                </Typography>
                <Stack spacing={1}>
                  {(
                    [
                      ['درخواست ارسال‌شده', requestJson],
                      ['پاسخ دریافت‌شده', responseJson],
                    ] as Array<[string, unknown]>
                  ).map(([label, value]) =>
                    value === undefined ? null : (
                      <LogJsonPanel key={String(label)} label={label} value={value} />
                    ),
                  )}
                </Stack>
              </Box>
            ) : null}

            {item.rawPayload !== undefined ? (
              <LogJsonPanel label="Payload خام ثبت‌شده" value={item.rawPayload} />
            ) : null}

            <LogJsonPanel label="کل گزارش JSON" value={item} />

            <Divider />

            <Box>
              <Typography variant="subtitle2" fontWeight={900} sx={{ mb: 1 }}>
                جزئیات قابل خواندن
              </Typography>
              {details.length ? (
                <Grid container spacing={1}>
                  {details.map((entry) => (
                    <Grid key={entry.key} size={{ xs: 12, md: 6 }}>
                      <Paper
                        elevation={0}
                        sx={{ p: 1.25, borderRadius: 2, border: 1, borderColor: 'divider' }}
                      >
                        <Typography variant="caption" color="text.secondary">
                          {entry.label}
                        </Typography>
                        <Stack direction="row" alignItems="center" gap={0.5}>
                          <Typography
                            variant="body2"
                            fontWeight={800}
                            sx={{ wordBreak: 'break-word', flex: 1 }}
                          >
                            {entry.value}
                          </Typography>
                          <CopyValueButton value={metadata?.[entry.key]} label={entry.label} />
                        </Stack>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  جزئیات metadata برای این خطا ثبت نشده است.
                </Typography>
              )}
            </Box>

            {item.stack ? (
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Stack فنی
                </Typography>
                <Paper
                  elevation={0}
                  sx={{
                    p: 1.5,
                    borderRadius: 2,
                    bgcolor: 'rgba(var(--mui-palette-text-primaryChannel) / 0.06)',
                    maxHeight: 260,
                    overflow: 'auto',
                  }}
                >
                  <Typography
                    variant="caption"
                    component="pre"
                    dir="ltr"
                    sx={{ m: 0, whiteSpace: 'pre-wrap' }}
                  >
                    {item.stack}
                  </Typography>
                </Paper>
              </Box>
            ) : null}
            {item.resolvedNote ? (
              <Paper
                elevation={0}
                sx={{ p: 1.25, borderRadius: 2, border: 1, borderColor: 'success.light' }}
              >
                <Typography variant="caption" color="success.main" fontWeight={900}>
                  توضیح حل شدن
                </Typography>
                <Typography variant="body2">{formatDiagnosticValue(item.resolvedNote)}</Typography>
              </Paper>
            ) : null}
            <Typography variant="caption" color="text.secondary">
              ثبت: {formatDate(item.createdAt)} | آخرین تغییر: {formatDate(item.updatedAt)}
            </Typography>
          </Stack>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export default function ErrorLogsView() {
  const model = useErrorLogsViewController();
  return renderErrorLogsView(model);
}
