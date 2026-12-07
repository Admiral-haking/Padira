'use client';

import { Alert, Box, Chip, Stack, Typography } from '@mui/material';
import {
  formatDigikalaTransferDiagnostic,
  formatTransferObservedValue,
} from '@/services/digikala/transfer-diagnostic';
import { summarizeTransferResults } from '@/services/digikala/transfer-ui-state';
import { TransferStatusSummary } from './transfer-status-summary';

export type TransferOutcomeItem = {
  targetVendor?: string;
  product_variant_id?: number;
  supplier_code?: string;
  color?: string;
  size?: string;
  ok?: boolean;
  outcome?: string;
  jobStatus?: string;
  created?: string;
  message?: string;
  error?: string;
  code?: string;
  status?: number;
  readback?: Record<string, unknown>;
  requestDiagnostics?: {
    fields?: string[];
    variantTheme?: string;
    themeValueCount?: number;
    sizeGuideFieldCount?: number;
    hasWarranty?: boolean;
  };
};

function mismatchText(item: TransferOutcomeItem) {
  const readback = item.readback;
  if (!readback || readback.verified !== false) return null;
  const fields = [
    ['قیمت (ریال)', readback.expectedPrice, readback.observedPrice],
    ['موجودی (عدد)', readback.expectedStock, readback.observedStock],
    ['فعال‌بودن', readback.expectedActive, readback.observedActive],
  ].filter(([, expected, observed]) => expected !== undefined || observed !== undefined);
  return fields.length
    ? fields
        .map(
          ([label, expected, observed]) =>
            `${label}: انتظار ${formatTransferObservedValue(expected)} / مقصد ${formatTransferObservedValue(observed)}`,
        )
        .join('، ')
    : 'نتیجهٔ خواندن مجدد با درخواست برابر نیست.';
}

export function TransferOutcomeDetails({ items }: { items: TransferOutcomeItem[] }) {
  if (!items.length) return null;
  const summary = summarizeTransferResults(items);
  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      <TransferStatusSummary summary={summary} />
      {items.map((item, index) => {
        const mismatch = mismatchText(item);
        const label =
          item.readback?.verified === true &&
          (item.ok || item.outcome === 'verified' || item.created === 'already_exists')
            ? 'تأیید شد'
            : ['queued', 'accepted'].includes(String(item.jobStatus))
              ? 'در صف fast-lane'
              : item.jobStatus === 'running'
                ? 'در حال اجرا'
                : item.outcome === 'pending_reconciliation'
                  ? 'نتیجه قطعی نیست'
                  : item.outcome === 'blocked'
                    ? 'نیازمند تکمیل'
                    : mismatch
                      ? 'مغایرت با مقصد'
                      : 'انتقال ناموفق';
        return (
          <Box
            key={`${item.targetVendor ?? 'target'}-${item.product_variant_id ?? index}-${item.supplier_code ?? index}`}
            sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1 }}
          >
            <Stack direction="row" gap={0.75} flexWrap="wrap" alignItems="center" useFlexGap>
              <Typography variant="caption" fontWeight={700}>
                {item.targetVendor || 'پنل مقصد'}
              </Typography>
              <Typography variant="caption" dir="ltr">
                {item.product_variant_id ?? '—'}
                {item.supplier_code ? ` / ${item.supplier_code}` : ''}
              </Typography>
              <Typography variant="caption">
                {item.color || '—'}
                {item.size ? ` / ${item.size}` : ''}
              </Typography>
              <Chip
                size="small"
                color={
                  item.ok
                    ? 'success'
                    : ['queued', 'accepted', 'running'].includes(String(item.jobStatus))
                      ? 'info'
                      : item.outcome === 'pending_reconciliation' ||
                          item.outcome === 'blocked' ||
                          mismatch
                        ? 'warning'
                        : 'error'
                }
                label={label}
              />
            </Stack>
            {(item.message || item.error || mismatch || item.code || item.status) && (
              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                sx={{ mt: 0.5, overflowWrap: 'anywhere' }}
              >
                {mismatch ||
                  formatDigikalaTransferDiagnostic({
                    message: item.message,
                    error: item.error,
                    code: item.code,
                    status: item.status,
                    readbackVerified:
                      typeof item.readback?.verified === 'boolean'
                        ? item.readback.verified
                        : undefined,
                  })}
              </Typography>
            )}
            {item.requestDiagnostics ? (
              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                sx={{ mt: 0.5, overflowWrap: 'anywhere' }}
              >
                فیلدهای request: {item.requestDiagnostics.fields?.join('، ') || 'دریافت نشد'} — نوع
                تنوع: {item.requestDiagnostics.variantTheme || 'نامشخص'} — theme:{' '}
                {item.requestDiagnostics.themeValueCount ?? 0} — راهنمای سایز:{' '}
                {item.requestDiagnostics.sizeGuideFieldCount ?? 0}
              </Typography>
            ) : null}
          </Box>
        );
      })}
      <Alert severity="info" sx={{ py: 0.25 }}>
        موفقیت نهایی فقط با read-back معتبر ثبت می‌شود؛ مغایرت یا timeout به معنی تأیید انتقال نیست.
      </Alert>
    </Stack>
  );
}
