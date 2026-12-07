'use client';

import { Alert, AlertTitle, Box, Button, Chip, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { numberFormatter } from '../inventory-comparison-helpers';
import type { InventorySyncReport } from '../inventory-comparison-types';

type Props = {
  report: InventorySyncReport;
  syncing: boolean;
  onClose: () => void;
  onRetry: (variantIds: string[]) => void;
};

export default function InventorySyncReportAlert({ report, syncing, onClose, onRetry }: Props) {
  const failedVariantIds = report.results
    .filter((item) => item.status !== 'success')
    .map((item) => item.variantId);

  return (
    <Alert
      severity={report.severity}
      onClose={onClose}
      sx={{ borderRadius: 3, alignItems: 'flex-start' }}
    >
      <AlertTitle sx={{ fontWeight: 900 }}>
        {report.severity === 'success'
          ? 'همگام‌سازی کامل شد'
          : report.severity === 'warning'
            ? 'همگام‌سازی ناقص بود'
            : 'همگام‌سازی انجام نشد'}
      </AlertTitle>
      <Stack spacing={1}>
        <Stack direction="row" gap={0.75} flexWrap="wrap" useFlexGap>
          <Chip
            size="small"
            color="success"
            variant="outlined"
            label={`${numberFormatter.format(report.synced)} تنوع موفق`}
          />
          {report.partial > 0 ? (
            <Chip
              size="small"
              color="warning"
              variant="outlined"
              label={`${numberFormatter.format(report.partial)} ناقص`}
            />
          ) : null}
          {report.failed > 0 ? (
            <Chip
              size="small"
              color="error"
              variant="outlined"
              label={`${numberFormatter.format(report.failed)} ناموفق`}
            />
          ) : null}
          {report.skipped > 0 ? (
            <Chip
              size="small"
              variant="outlined"
              label={`${numberFormatter.format(report.skipped)} بدون درخواست`}
            />
          ) : null}
          <Chip
            size="small"
            variant="outlined"
            label={`${numberFormatter.format(report.serviceSucceeded)} درخواست موفق از ${numberFormatter.format(report.serviceRequests)}`}
          />
        </Stack>
        {report.truncated ? (
          <Typography variant="caption" color="warning.dark">
            حداکثر {numberFormatter.format(100)} تنوع در هر نوبت پردازش می‌شود؛ بخشی از انتخاب این
            نوبت ارسال نشد.
          </Typography>
        ) : null}
        {report.errors.length ? (
          <Box component="ul" sx={{ m: 0, pr: 2.5, maxHeight: 180, overflowY: 'auto' }}>
            {report.errors.map((message, index) => (
              <Typography
                component="li"
                variant="caption"
                dir="auto"
                key={`${message}-${index}`}
                sx={{ mb: 0.5, overflowWrap: 'anywhere' }}
              >
                {message}
              </Typography>
            ))}
          </Box>
        ) : null}
        <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
          {failedVariantIds.length ? (
            <Button
              size="small"
              variant="outlined"
              disabled={syncing}
              onClick={() => onRetry(failedVariantIds)}
            >
              تلاش دوباره موارد ناموفق
            </Button>
          ) : null}
          <Button size="small" component={Link} href="/admin/marketplace-health">
            بررسی سلامت سرویس‌ها
          </Button>
        </Stack>
      </Stack>
    </Alert>
  );
}
