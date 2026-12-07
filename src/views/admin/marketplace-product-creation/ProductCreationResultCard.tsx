'use client';

import {
  Alert,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { ProductCreationOperationResult } from '@/domain/product-creation/operation';
import type { ProductCreationResult } from './use-product-creation-submit';

const STATUS_LABELS: Record<string, string> = {
  not_started: 'شروع نشده',
  preflight_failed: 'پیش‌اعتبارسنجی ناموفق',
  submission_started: 'ارسال شروع شد؛ تأیید نشده',
  accepted_unverified: 'پذیرفته شد؛ read-back لازم است',
  queued: 'در صف پردازش',
  accepted: 'پذیرفته‌شده؛ در انتظار read-back',
  running: 'در حال پردازش',
  verified: 'تأییدشده با read-back',
  succeeded: 'تأییدشده با read-back',
  done: 'تأییدشده با read-back',
  already_exists_verified: 'از قبل موجود و تأییدشده',
  already_exists: 'از قبل موجود؛ نیازمند read-back',
  partial: 'ناقص',
  pending_reconciliation: 'نیازمند بررسی مجدد',
  timeout_unknown: 'نتیجه قطعی نیست',
  readback_missing: 'read-back ناقص',
  readback_mismatch: 'مغایرت با مقصد',
  validation_failed: 'رد اعتبارسنجی مقصد',
  auth_failed: 'خطای دسترسی مقصد',
  rate_limited: 'محدودیت درخواست',
  failed: 'ناموفق قطعی',
  error: 'خطا',
  unsupported: 'پشتیبانی‌نشده',
  ambiguous: 'وضعیت مبهم؛ بدون retry خودکار',
  skipped: 'رد شد / اجرا نشد',
  blocked: 'متوقف‌شده',
};

function statusColor(status: string): 'success' | 'warning' | 'error' | 'info' {
  if (['verified', 'already_exists_verified', 'succeeded', 'done'].includes(status))
    return 'success';
  if (
    [
      'partial',
      'pending_reconciliation',
      'timeout_unknown',
      'readback_mismatch',
      'accepted_unverified',
      'submission_started',
      'queued',
      'accepted',
      'running',
      'already_exists',
      'readback_missing',
      'ambiguous',
    ].includes(status)
  )
    return 'warning';
  if (
    [
      'failed',
      'validation_failed',
      'auth_failed',
      'blocked',
      'skipped',
      'error',
      'unsupported',
    ].includes(status)
  )
    return 'error';
  return 'info';
}

function platformLabel(platform: string) {
  const labels: Record<string, string> = {
    digikala: 'دیجی‌کالا',
    basalaam: 'باسلام',
    snapp: 'اسنپ‌شاپ',
  };
  return labels[platform] || platform;
}

function valuesLabel(values?: Record<string, unknown>) {
  if (!values) return '—';
  const labels: Record<string, string> = {
    price: 'قیمت (واحد مقصد)',
    stock: 'موجودی قابل‌فروش',
    active: 'فعال',
  };
  return ['price', 'stock', 'active']
    .filter((key) => values[key] !== undefined)
    .map(
      (key) =>
        `${labels[key]}: ${key === 'active' ? (values[key] ? 'بله' : 'خیر') : String(values[key])}`,
    )
    .join(' | ');
}

function OperationDetails({ operation }: { operation: ProductCreationOperationResult }) {
  return (
    <Stack spacing={1.25} aria-label="نتیجه تفکیک‌شدهٔ عملیات">
      <Alert severity={operation.status === 'verified' ? 'success' : 'warning'}>
        موفقیت نهایی فقط با read-back معتبر ثبت می‌شود؛ مغایرت یا timeout به معنی تأیید انتقال نیست.
      </Alert>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Chip label={`کل: ${operation.summary.total}`} variant="outlined" />
        <Chip
          label={`تأییدشده: ${operation.summary.verified}`}
          color="success"
          variant="outlined"
        />
        <Chip
          label={`در انتظار: ${operation.summary.pending}`}
          color="warning"
          variant="outlined"
        />
        <Chip label={`خطا: ${operation.summary.failed}`} color="error" variant="outlined" />
        <Chip
          label={`مغایرت: ${operation.summary.mismatched}`}
          color="warning"
          variant="outlined"
        />
      </Stack>
      {operation.destinations.map((destination) => (
        <Card key={`${destination.platform}:${destination.vendorId}:${destination.categoryId}`}>
          <CardContent>
            <Stack spacing={1}>
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
                <Typography fontWeight={800}>
                  {platformLabel(destination.platform)} · {destination.vendorId}
                </Typography>
                <Chip
                  size="small"
                  label={STATUS_LABELS[destination.status] || destination.status}
                  color={statusColor(destination.status)}
                />
              </Stack>
              <Divider />
              <Box sx={{ overflowX: 'auto' }}>
                <Table size="small" sx={{ minWidth: 720 }} aria-label="واریانت‌های مقصد">
                  <TableHead>
                    <TableRow>
                      <TableCell>کد فروشنده</TableCell>
                      <TableCell>شناسه مقصد</TableCell>
                      <TableCell>وضعیت</TableCell>
                      <TableCell>مقدار مورد انتظار</TableCell>
                      <TableCell>مقدار مشاهده‌شده</TableCell>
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
                            label={STATUS_LABELS[variant.status] || variant.status}
                            color={statusColor(variant.status)}
                          />
                        </TableCell>
                        <TableCell dir="ltr">{valuesLabel(variant.expected)}</TableCell>
                        <TableCell dir="ltr">{valuesLabel(variant.observed)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
}

export function ProductCreationResultCard({
  result,
  operation,
}: {
  result: ProductCreationResult;
  operation?: ProductCreationOperationResult | null;
}) {
  const payload = result.job && typeof result.job === 'object' ? (result.job as any) : result;
  const details = payload.result && typeof payload.result === 'object' ? payload.result : payload;
  const rows = Array.isArray(details?.variants)
    ? details.variants
    : Array.isArray(details?.variantResults)
      ? details.variantResults
      : [];
  const linkage = details?.linkage;
  const status = String(
    operation?.status || result.status || payload.status || details?.status || 'unknown',
  );
  const verified = rows.filter(
    (row: any) => row?.verified === true || row?.readback?.verified === true,
  ).length;
  const allReadbackVerified = rows.length > 0 && verified === rows.length;
  const readbackVerified =
    operation?.status === 'verified' ||
    allReadbackVerified ||
    result.readbackVerified === true ||
    payload.readbackVerified === true ||
    details.readbackVerified === true;
  const displayStatus =
    !readbackVerified && ['verified', 'succeeded', 'done'].includes(status)
      ? 'pending_reconciliation'
      : status;
  const mismatchCount = rows.filter((row: any) =>
    ['readback_mismatch', 'mismatch'].includes(String(row?.status || row?.created)),
  ).length;
  const failedCount = rows.filter((row: any) => {
    const rowStatus = String(row?.status || row?.created || '');
    return !row?.verified && !row?.readback?.verified && ['failed', 'error'].includes(rowStatus);
  }).length;
  const pendingCount = Math.max(0, rows.length - verified - mismatchCount - failedCount);
  const severity = result.error ? 'error' : statusColor(displayStatus);
  const hasOperationVariantDetails = Boolean(
    operation?.destinations.some((destination) => destination.variants.length > 0),
  );
  const showDirectVariantDetails = !hasOperationVariantDetails && rows.length > 0;

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
            <Typography variant="h6">نتیجه مرحله اخیر</Typography>
            <Chip label={STATUS_LABELS[displayStatus] || 'وضعیت نامشخص'} color={severity} />
          </Stack>
          <Alert severity={severity}>
            {result.error ||
              (displayStatus === 'partial'
                ? 'عملیات ناقص بود؛ نتیجهٔ هر مقصد و واریانت را بررسی کنید.'
                : displayStatus === 'readback_mismatch'
                  ? 'مقدار مقصد با مقدار مورد انتظار برابر نیست؛ اصلاح خودکار انجام نشد.'
                  : displayStatus === 'pending_reconciliation' ||
                      displayStatus === 'timeout_unknown'
                    ? 'درخواست پذیرفته شد اما read-back کامل نیست؛ تطبیق مجدد لازم است.'
                    : displayStatus === 'queued' || displayStatus === 'running'
                      ? 'عملیات در حال پردازش است؛ وضعیت واریانت‌ها به‌روزرسانی می‌شود.'
                      : readbackVerified
                        ? 'تمام واریانت‌ها با read-back معتبر تأیید شدند.'
                        : 'پاسخ مقصد دریافت شد؛ موفقیت نهایی هنوز با read-back تأیید نشده است.')}
          </Alert>
          {hasOperationVariantDetails ? <OperationDetails operation={operation!} /> : null}
          {!hasOperationVariantDetails ? (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} flexWrap="wrap" useFlexGap>
              {payload._id ? (
                <Chip label={`شناسه عملیات: ${payload._id}`} variant="outlined" />
              ) : null}
              {payload.operationId ? (
                <Chip label={`operation ID: ${payload.operationId}`} variant="outlined" />
              ) : null}
              {details.productId ? (
                <Chip label={`محصول مقصد: ${details.productId}`} variant="outlined" />
              ) : null}
              {rows.length ? (
                <Chip
                  label={`read-back: ${verified} از ${rows.length}`}
                  color={readbackVerified ? 'success' : 'warning'}
                />
              ) : null}
              {linkage?.status ? (
                <Chip label={`اتصال محلی: ${linkage.status}`} variant="outlined" />
              ) : null}
            </Stack>
          ) : null}
          {showDirectVariantDetails ? (
            <Stack direction="row" flexWrap="wrap" gap={0.75} useFlexGap>
              <Chip
                size="small"
                color="success"
                variant="outlined"
                label={`تأییدشده: ${verified}`}
              />
              <Chip
                size="small"
                color="warning"
                variant="outlined"
                label={`در انتظار بررسی: ${pendingCount}`}
              />
              {mismatchCount ? (
                <Chip
                  size="small"
                  color="warning"
                  variant="outlined"
                  label={`مغایرت: ${mismatchCount}`}
                />
              ) : null}
              {failedCount ? (
                <Chip
                  size="small"
                  color="error"
                  variant="outlined"
                  label={`ناموفق قطعی: ${failedCount}`}
                />
              ) : null}
            </Stack>
          ) : null}
          {showDirectVariantDetails ? (
            <Box sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}>
              <Table size="small" sx={{ minWidth: 680 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>کد فروشنده</TableCell>
                    <TableCell>وضعیت</TableCell>
                    <TableCell>read-back</TableCell>
                    <TableCell>توضیح</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row: any, index: number) => {
                    const rowVerified = row?.verified === true || row?.readback?.verified === true;
                    const rowStatus = String(
                      row?.status || row?.created || (rowVerified ? 'verified' : 'unknown'),
                    );
                    return (
                      <TableRow key={`${row?.supplier_code || row?.sku || 'row'}-${index}`}>
                        <TableCell dir="ltr">{row?.supplier_code || row?.sku || '—'}</TableCell>
                        <TableCell>{STATUS_LABELS[rowStatus] || 'وضعیت نامشخص'}</TableCell>
                        <TableCell>{rowVerified ? 'تأیید شد' : 'قطعی نیست'}</TableCell>
                        <TableCell>
                          {row?.message ||
                            row?.error ||
                            (rowVerified
                              ? 'مقدار مقصد با انتظار تطبیق دارد'
                              : 'نیازمند بررسی مقصد')}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Box>
          ) : null}
          {!hasOperationVariantDetails && linkage?.status === 'partial' ? (
            <Alert severity="warning">
              ثبت اتصال محلی کامل نشد: {linkage.error || linkage.reason || 'واریانت معتبر پیدا نشد'}
            </Alert>
          ) : null}
          <Accordion variant="outlined">
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              جزئیات فنی پاسخ (اختیاری)
            </AccordionSummary>
            <AccordionDetails>
              <Box
                component="pre"
                sx={{
                  m: 0,
                  p: 1.5,
                  maxHeight: 240,
                  overflow: 'auto',
                  bgcolor: 'action.hover',
                  direction: 'ltr',
                  textAlign: 'left',
                  borderRadius: 1,
                  fontSize: '0.75rem',
                  overflowWrap: 'anywhere',
                }}
              >
                {JSON.stringify(result, null, 2)}
              </Box>
            </AccordionDetails>
          </Accordion>
        </Stack>
      </CardContent>
    </Card>
  );
}
