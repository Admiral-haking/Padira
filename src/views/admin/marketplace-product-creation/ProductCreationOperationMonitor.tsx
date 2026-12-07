'use client';

import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { ProviderResponseEvidence } from '@/services/marketplace/product-creation/provider-response-evidence';
import type { ProductCreationOperationResult } from '@/domain/product-creation/operation';
import {
  operationStatusLabel,
  type OperationDestinationSnapshot,
  type OperationSnapshot,
} from './use-product-creation-operation';
import { ProductCreationResponseInspector } from './ProductCreationResponseInspector';

function statusColor(status: string): 'success' | 'warning' | 'error' | 'info' | 'default' {
  if (['succeeded', 'verified', 'already_exists_verified'].includes(status)) return 'success';
  if (
    [
      'partial',
      'pending_reconciliation',
      'timeout_unknown',
      'queued',
      'running',
      'readback_mismatch',
    ].includes(status)
  )
    return 'warning';
  if (['failed', 'blocked'].includes(status)) return 'error';
  return 'default';
}

function variantStatusLabel(status: string) {
  const labels: Record<string, string> = {
    not_started: 'شروع نشده',
    preflight_failed: 'پیش‌اعتبارسنجی ناموفق',
    submission_started: 'ارسال شروع شد؛ تأیید نشده',
    verified: 'تأییدشده با read-back',
    already_exists_verified: 'از قبل وجود داشت و تأیید شد',
    readback_mismatch: 'مغایرت با مقصد',
    pending_reconciliation: 'در انتظار بررسی مجدد',
    timeout_unknown: 'نتیجه قطعی نیست',
    validation_failed: 'رد اعتبارسنجی',
    auth_failed: 'خطای دسترسی',
    rate_limited: 'محدودیت درخواست',
    failed: 'ناموفق قطعی',
    skipped: 'رد شد / اجرا نشد',
    ambiguous: 'مبهم',
    accepted_unverified: 'پذیرفته شد؛ تأیید نشده',
  };
  return labels[status] || status;
}

function platformLabel(platform: string) {
  const labels: Record<string, string> = {
    digikala: 'دیجی‌کالا',
    basalaam: 'باسلام',
    snapp: 'اسنپ‌شاپ',
  };
  return labels[platform] || platform;
}

function evidenceOf(row: OperationDestinationSnapshot): ProviderResponseEvidence | null {
  const value = row.result?.responseEvidence;
  return value && typeof value === 'object' ? (value as ProviderResponseEvidence) : null;
}

export function ProductCreationOperationMonitor({
  snapshot,
  error,
  onRetry,
}: {
  snapshot: OperationSnapshot;
  error?: string | null;
  onRetry?: (childJobIds: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [inspectedJobId, setInspectedJobId] = useState<string | null>(null);
  const rows = snapshot.destinations;
  const retryable = useMemo(
    () => new Set(['failed', 'partial', 'pending_reconciliation', 'timeout_unknown']),
    [],
  );
  const inspected = rows.find((row) => row.jobId === inspectedJobId);
  const summary = snapshot.summary || {};

  return (
    <Stack spacing={1.5} dir="rtl">
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
        <Box>
          <Typography variant="h6" fontWeight={800}>
            پایش زندهٔ عملیات چندپنلی
          </Typography>
          <Typography variant="caption" color="text.secondary" dir="ltr" sx={{ display: 'block' }}>
            operation: {snapshot.operationId}
          </Typography>
        </Box>
        <Chip label={operationStatusLabel(snapshot.status)} color={statusColor(snapshot.status)} />
      </Stack>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        flexWrap="wrap"
        useFlexGap
        role="status"
      >
        <Chip label={`کل: ${summary.total ?? rows.length}`} variant="outlined" />
        <Chip label={`تأییدشده: ${summary.verified ?? 0}`} color="success" variant="outlined" />
        <Chip label={`نیازمند بررسی: ${summary.pending ?? 0}`} color="warning" variant="outlined" />
        <Chip label={`خطا: ${summary.failed ?? 0}`} color="error" variant="outlined" />
        <Chip label={`مغایرت: ${summary.mismatched ?? 0}`} color="warning" variant="outlined" />
      </Stack>
      {error ? (
        <Alert severity="warning" role="alert">
          {error}
        </Alert>
      ) : null}
      {onRetry && selected.length ? (
        <Button
          variant="outlined"
          onClick={() => onRetry(selected)}
          sx={{ minHeight: 44, alignSelf: 'flex-start' }}
        >
          retry مقصدهای انتخاب‌شده ({selected.length})
        </Button>
      ) : null}
      <Box sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}>
        <Table size="small" sx={{ minWidth: 900 }} aria-label="نتیجه عملیات ایجاد کالا">
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">انتخاب</TableCell>
              <TableCell>پلتفرم / vendor</TableCell>
              <TableCell>دسته</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell>پیشرفت</TableCell>
              <TableCell>تلاش</TableCell>
              <TableCell>job ID</TableCell>
              <TableCell>پاسخ</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => {
              const canRetry = retryable.has(row.status);
              const checked = selected.includes(row.jobId);
              const progress = row.progress;
              return (
                <TableRow
                  key={row.jobId || `${row.destination.platform}:${row.destination.vendorId}`}
                >
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={checked}
                      disabled={!canRetry}
                      onChange={() =>
                        setSelected((current) =>
                          checked
                            ? current.filter((id) => id !== row.jobId)
                            : [...current, row.jobId],
                        )
                      }
                      inputProps={{ 'aria-label': `انتخاب retry برای ${row.destination.vendorId}` }}
                      sx={{ minWidth: 44, minHeight: 44 }}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {platformLabel(row.destination.platform)}
                    </Typography>
                    <Typography variant="caption" dir="ltr" sx={{ display: 'block' }}>
                      {row.destination.vendorId}
                    </Typography>
                  </TableCell>
                  <TableCell dir="ltr">{row.destination.categoryId}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={operationStatusLabel(row.status)}
                      color={statusColor(row.status)}
                    />
                  </TableCell>
                  <TableCell dir="ltr">
                    {progress ? `${progress.completed}/${progress.total}` : '—'}
                  </TableCell>
                  <TableCell dir="ltr">{row.attempts ?? 0}</TableCell>
                  <TableCell dir="ltr" sx={{ maxWidth: 220, overflowWrap: 'anywhere' }}>
                    {row.jobId || '—'}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="text"
                      onClick={() => setInspectedJobId(row.jobId)}
                      disabled={!evidenceOf(row)}
                      sx={{ minWidth: 44, minHeight: 44 }}
                    >
                      مشاهده
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Box>
      {snapshot.normalizedOperation ? (
        <NormalizedOperationDetails operation={snapshot.normalizedOperation} />
      ) : null}
      {inspected ? <ProductCreationResponseInspector evidence={evidenceOf(inspected)} /> : null}
    </Stack>
  );
}

function NormalizedOperationDetails({ operation }: { operation: ProductCreationOperationResult }) {
  return (
    <Stack spacing={1.5} aria-label="نتیجهٔ تفکیک‌شدهٔ هر واریانت">
      <Alert severity={operation.status === 'verified' ? 'success' : 'warning'}>
        موفقیت نهایی فقط با read-back معتبر ثبت می‌شود؛ مغایرت یا timeout به معنی تأیید انتقال نیست.
      </Alert>
      {operation.destinations.map((destination) => (
        <Card
          key={`${destination.platform}:${destination.vendorId}:${destination.categoryId}`}
          variant="outlined"
        >
          <CardContent>
            <Stack spacing={1}>
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
                <Typography fontWeight={800}>
                  {platformLabel(destination.platform)} · {destination.vendorId}
                </Typography>
                <Chip
                  size="small"
                  label={variantStatusLabel(destination.status)}
                  color={statusColor(destination.status)}
                />
              </Stack>
              {destination.variants.length ? (
                <Box sx={{ overflowX: 'auto' }}>
                  <Table
                    size="small"
                    sx={{ minWidth: 680 }}
                    aria-label={`واریانت‌های ${destination.vendorId}`}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell>کد فروشنده</TableCell>
                        <TableCell>شناسه مقصد</TableCell>
                        <TableCell>وضعیت</TableCell>
                        <TableCell>انتظار</TableCell>
                        <TableCell>مشاهده‌شده</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {destination.variants.map((variant) => (
                        <TableRow key={`${destination.vendorId}:${variant.supplierCode}`}>
                          <TableCell dir="ltr">{variant.supplierCode || '—'}</TableCell>
                          <TableCell dir="ltr">{variant.targetVariantId || '—'}</TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={variantStatusLabel(variant.status)}
                              color={statusColor(variant.status)}
                            />
                          </TableCell>
                          <TableCell dir="ltr" sx={{ whiteSpace: 'pre-wrap' }}>
                            {formatExpected(variant.expected)}
                          </TableCell>
                          <TableCell dir="ltr" sx={{ whiteSpace: 'pre-wrap' }}>
                            {formatExpected(variant.observed)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  هنوز نتیجهٔ واریانت از مقصد دریافت نشده است.
                </Typography>
              )}
            </Stack>
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
}

function formatExpected(value: Record<string, unknown> | undefined) {
  if (!value) return '—';
  const parts = Object.entries(value)
    .filter(([key]) => ['price', 'stock', 'active'].includes(key))
    .map(([key, item]) => `${key}: ${String(item)}`);
  return parts.join(' | ') || '—';
}
