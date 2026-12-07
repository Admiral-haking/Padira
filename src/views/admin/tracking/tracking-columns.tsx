'use client';

import { Button, Stack, Typography } from '@mui/material';
import Link from 'next/link';

import type { DataColumn } from '@/components/admin/data-list';
import StatusBadge from '@/components/admin/status-badge';
import { adminReadoutSx, adminFullTextSx, faNumber } from '@/components/admin/admin-tokens';

import { getTrackServiceLabel, TrackServiceIcon } from './utils/service-utils';
import { normalizeServiceAmount } from './utils/amount';
import { dateFormatter, orderStatusLabels, statusToFa, trackingCodesOf } from './tracking-helpers';
import TrackingDetailsDialog from './components/TrackingDetailsDialog';
import type { TrackingListResponse } from './type';

type TrackingItem = TrackingListResponse['items'][number];

export interface TrackingColumnDeps {
  page: number;
  onCopyOne: (item: TrackingItem) => void;
  onBasalaamAction: Parameters<typeof TrackingDetailsDialog>[0]['onBasalaamAction'];
  onWebsiteAction: Parameters<typeof TrackingDetailsDialog>[0]['onWebsiteAction'];
}

/** Order status → badge tone. Anything unmapped stays neutral, not "default red". */
function orderStatusTone(status?: string) {
  if (status === 'paid' || status === 'delivered') return 'success' as const;
  if (status === 'canceled' || status === 'cancelled') return 'critical' as const;
  if (status === 'refunded') return 'warning' as const;
  return 'neutral' as const;
}

/**
 * Columns for the shipment-tracking list.
 *
 * The previous row was built almost entirely out of `Chip`s — service, order id,
 * order status, created date, updated date, shipping service, shipment status and
 * every tracking code, each in its own colour, eight to twelve per row. At a
 * glance nothing was primary and the two date chips (`info` outlined, `warning`
 * filled) drew more attention than the order number. Only genuine state is a
 * badge now; identifiers and timestamps are plain text.
 */
export function buildTrackingColumns(deps: TrackingColumnDeps): DataColumn<TrackingItem>[] {
  const { page, onCopyOne, onBasalaamAction, onWebsiteAction } = deps;

  return [
    {
      key: 'order',
      header: 'سفارش',
      role: 'title',
      render: (item, index) => (
        <Stack sx={{ gap: 0.5, minWidth: 0 }}>
          <Stack
            direction="row"
            alignItems="center"
            flexWrap="wrap"
            sx={{ gap: 0.75, minWidth: 0 }}
          >
            <Typography variant="caption" color="text.secondary" sx={adminReadoutSx}>
              {faNumber(index + 1 + (page - 1) * 50)}
            </Typography>
            <Typography variant="subtitle2" sx={{ ...adminReadoutSx, fontWeight: 800 }}>
              {item.orderId}
            </Typography>
            <StatusBadge
              tone="neutral"
              icon={<TrackServiceIcon serviceId={item.serviceId} />}
              label={getTrackServiceLabel(item.serviceId)}
            />
            {item.orderStatus ? (
              <StatusBadge
                tone={orderStatusTone(item.orderStatus)}
                label={orderStatusLabels[item.orderStatus] || item.orderStatus}
              />
            ) : null}
          </Stack>
          <Typography variant="caption" color="text.secondary">
            ثبت {dateFormatter.format(new Date(item.createdAt))} — بروزرسانی{' '}
            {dateFormatter.format(new Date(item.updatedAt))}
          </Typography>
        </Stack>
      ),
    },
    {
      key: 'customer',
      header: 'گیرنده',
      render: (item) => (
        <Stack sx={{ gap: 0.25, minWidth: 0 }}>
          <Typography variant="body2" sx={adminFullTextSx}>
            {item.customerName || '—'}
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            dir="ltr"
            sx={{ ...adminReadoutSx, fontWeight: 500, textAlign: 'start' }}
          >
            {item.customerPhone || '—'}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={adminFullTextSx}>
            {[item.customerState, item.customerCity].filter(Boolean).join('، ') || '—'}
          </Typography>
        </Stack>
      ),
    },
    {
      key: 'tracking',
      header: 'رهگیری',
      role: 'wide',
      render: (item) => {
        const codes = trackingCodesOf(item);
        // Prefer the marketplace progressState, then the order status.
        const statusFa = statusToFa(item.progressState) ?? statusToFa(item.orderStatus);
        const isDgk = item.serviceId === 'dgk';
        return (
          <Stack sx={{ gap: 0.5, minWidth: 0, alignItems: 'flex-start' }}>
            {item.shippingServiceName ? (
              <Typography variant="body2">{item.shippingServiceName}</Typography>
            ) : null}
            {codes.length === 0 ? (
              <StatusBadge
                tone={statusFa ? 'info' : 'warning'}
                label={statusFa || 'در انتظار ارسال'}
              />
            ) : (
              <Stack direction="row" flexWrap="wrap" useFlexGap sx={{ gap: 0.5 }}>
                {codes.map((code) =>
                  isDgk ? (
                    <Typography
                      key={code}
                      component={Link}
                      href={`https://www.digikala.com/order-tracking/${code}/`}
                      target="_blank"
                      variant="caption"
                      dir="ltr"
                      sx={{
                        ...adminReadoutSx,
                        fontWeight: 700,
                        color: 'secondary.main',
                        textDecoration: 'underline',
                      }}
                    >
                      {code}
                    </Typography>
                  ) : (
                    <Typography
                      key={code}
                      variant="caption"
                      dir="ltr"
                      sx={{ ...adminReadoutSx, fontWeight: 700 }}
                    >
                      {code}
                    </Typography>
                  ),
                )}
              </Stack>
            )}
          </Stack>
        );
      },
    },
    {
      key: 'amount',
      header: 'مبلغ',
      align: 'end',
      render: (item) => (
        <Typography variant="body2" sx={{ ...adminReadoutSx, whiteSpace: 'nowrap' }}>
          {normalizeServiceAmount(item.serviceId, item.amount)}
        </Typography>
      ),
    },
    {
      key: 'actions',
      header: 'عملیات',
      role: 'actions',
      align: 'end',
      width: 190,
      render: (item) => (
        <Stack
          direction="row"
          sx={{ gap: 0.5, justifyContent: { xs: 'stretch', md: 'flex-end' }, minWidth: 0 }}
        >
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            onClick={() => onCopyOne(item)}
            sx={{ flex: { xs: 1, md: 'none' } }}
          >
            کپی متن
          </Button>
          <TrackingDetailsDialog
            item={item}
            onCopy={() => onCopyOne(item)}
            onBasalaamAction={onBasalaamAction}
            onWebsiteAction={onWebsiteAction}
          />
        </Stack>
      ),
    },
  ];
}
