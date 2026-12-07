'use client';

import { useEffect, useState } from 'react';
import { Alert, Box, Chip, Skeleton, Stack, Typography } from '@mui/material';

import { axiosRequest } from '@/utils/axios-request';
import type { VariantSyncPayloadRow } from '@/services/sync/variant-sync-payload';

import { numberFormatter, serviceLabels } from '../inventory-comparison-helpers';
import type { InventoryComparisonItem, ServiceName } from '../inventory-comparison-types';

const SERVICE_BY_KEY: Record<VariantSyncPayloadRow['service'], ServiceName> = {
  dgk: 'digikala',
  bsl: 'basalaam',
  snp: 'snapp',
};

function formatWhen(value?: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short', timeStyle: 'short' }).format(date);
}

/**
 * "What did we last send here, and does the channel still hold that number?"
 * The marketplace rows only show the channel's current value, so a drifted row
 * could not be attributed: rejected push, or a change made on the channel after
 * a successful one.
 */
export default function SyncPayloadPanel({ item }: { item: InventoryComparisonItem }) {
  const [rows, setRows] = useState<VariantSyncPayloadRow[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    let timers: ReturnType<typeof setTimeout>[] = [];
    let scheduled = false;
    setLoading(true);
    setRows(null);
    const load = async (initial = false) => {
      try {
        const response = await axiosRequest(
          `/api/admin/inventory-sync-payloads/${item.variantId}`,
          {
            credentials: 'include',
          },
        );
        if (!response.ok) throw new Error('failed');
        const payload = (await response.json()) as { rows: VariantSyncPayloadRow[] };
        if (!active) return;
        setRows(payload.rows);
        if (initial) setLoading(false);
        // A channel can acknowledge a write before its read endpoint reflects it.
        // Re-read at 2s, 5s and 10s while this panel is open.
        if (
          !scheduled &&
          payload.rows.some(
            (row) =>
              row.verificationStatus === 'pending' ||
              row.operationState === 'pending_confirmation' ||
              row.operationState === 'queued',
          )
        ) {
          scheduled = true;
          timers = [2000, 5000, 10000].map((delay) => setTimeout(() => void load(), delay));
        }
      } catch {
        if (active) {
          setRows([]);
          setLoading(false);
        }
      }
    };
    void load(true);
    return () => {
      active = false;
      timers.forEach(clearTimeout);
    };
  }, [item.variantId]);

  if (loading) return <Skeleton variant="rounded" height={72} />;
  if (!rows?.length) {
    return (
      <Alert severity="info" sx={{ py: 0.25 }}>
        هنوز ارسالی از سایت به مارکت‌پلیس‌ها برای این تنوع ثبت نشده است.
      </Alert>
    );
  }

  return (
    <Stack spacing={1}>
      {rows.map((row) => {
        const service = SERVICE_BY_KEY[row.service];
        const channelRows = item.services[service] ?? [];
        const channelRow = channelRows.find((candidate) => candidate.vendorId === row.vendorId);
        const currentQuantity = channelRow ? Number(channelRow.quantity ?? 0) : undefined;
        const sentStock = row.lastOutbound?.stock;
        const drifted =
          sentStock !== undefined &&
          currentQuantity !== undefined &&
          row.lastOutbound?.status === 'succeeded' &&
          sentStock !== currentQuantity;
        const operationState = drifted
          ? 'failed'
          : row.verificationStatus === 'verified' ||
              row.operationState === 'verified' ||
              row.operationState === 'confirmed'
            ? 'verified'
            : row.verificationStatus === 'partial' || row.operationState === 'partial'
              ? 'partial'
              : row.operationState === 'failed'
                ? 'failed'
                : row.operationState === 'queued'
                  ? 'queued'
                  : 'pending';

        return (
          <Box
            key={`${row.service}:${row.vendorId}`}
            sx={{
              p: 1.1,
              borderRadius: 1.5,
              border: 1,
              borderColor: drifted
                ? 'warning.light'
                : row.lastOutbound?.status === 'failed'
                  ? 'error.light'
                  : 'divider',
            }}
          >
            <Stack spacing={0.6}>
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="caption" fontWeight={800}>
                  {serviceLabels[service].label}
                </Typography>
                <Typography variant="caption" color="text.secondary" dir="ltr">
                  {row.vendorId}
                </Typography>
                <Chip
                  size="small"
                  color={
                    operationState === 'verified'
                      ? 'success'
                      : operationState === 'failed'
                        ? 'error'
                        : 'warning'
                  }
                  variant="outlined"
                  label={
                    {
                      queued: 'در صف',
                      pending: 'در انتظار تأیید',
                      verified: 'تأیید شد',
                      partial: 'تأیید ناقص',
                      failed: 'ناموفق',
                    }[operationState]
                  }
                />
              </Stack>

              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Typography variant="caption" color="text.secondary">
                  ارسال‌شده:{' '}
                  <Box component="span" sx={{ fontWeight: 800, color: 'text.primary' }}>
                    {sentStock === undefined ? '—' : numberFormatter.format(sentStock)}
                  </Box>
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  اکنون در کانال:{' '}
                  <Box
                    component="span"
                    sx={{ fontWeight: 800, color: drifted ? 'warning.main' : 'text.primary' }}
                  >
                    {currentQuantity === undefined ? '—' : numberFormatter.format(currentQuantity)}
                  </Box>
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  قابل فروش سایت هنگام ارسال:{' '}
                  {row.lastOutbound?.siteQuantity === undefined
                    ? '—'
                    : numberFormatter.format(row.lastOutbound.siteQuantity)}
                </Typography>
              </Stack>

              <Typography variant="caption" color="text.disabled">
                {formatWhen(row.lastOutbound?.at)} · موفق {numberFormatter.format(row.successCount)}{' '}
                / ناموفق {numberFormatter.format(row.failureCount)}
              </Typography>

              {drifted ? (
                <Typography variant="caption" color="warning.main">
                  عدد کانال با آخرین ارسال موفق یکی نیست؛ یعنی بعد از sync روی خود کانال تغییر کرده
                  است.
                </Typography>
              ) : null}
              {row.lastOutbound?.status === 'failed' && row.lastOutbound.error ? (
                <Typography variant="caption" color="error.main" sx={{ overflowWrap: 'anywhere' }}>
                  {row.lastOutbound.error}
                </Typography>
              ) : null}
            </Stack>
          </Box>
        );
      })}
    </Stack>
  );
}
