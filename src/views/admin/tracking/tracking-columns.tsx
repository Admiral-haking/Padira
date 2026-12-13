'use client';

import Link from 'next/link';

import { Button } from '@/components/ui/button';
import type { DataColumn } from '@/components/admin/data-list';
import StatusBadge from '@/components/admin/status-badge';

import { getTrackServiceLabel, TrackServiceIcon } from './utils/service-utils';
import { normalizeServiceAmount } from './utils/amount';
import { dateFormatter, orderStatusLabels, statusToFa, trackingCodesOf } from './tracking-helpers';
import TrackingDetailsDialog from './components/TrackingDetailsDialog';
import type { TrackingListResponse } from './type';

type TrackingItem = TrackingListResponse['items'][number];

export interface TrackingColumnDeps {
  page: number;
  onCopyOne: (item: TrackingItem) => void;
  onWebsiteAction: Parameters<typeof TrackingDetailsDialog>[0]['onWebsiteAction'];
}

/** Order status → badge tone. Anything unmapped stays neutral, not "default red". */
function orderStatusTone(status?: string) {
  if (status === 'paid' || status === 'delivered') return 'success' as const;
  if (status === 'canceled' || status === 'cancelled') return 'critical' as const;
  if (status === 'refunded') return 'warning' as const;
  return 'neutral' as const;
}

/** Compact shipment row content with status badges and plain order readouts. */
export function buildTrackingColumns(deps: TrackingColumnDeps): DataColumn<TrackingItem>[] {
  const { page, onCopyOne, onWebsiteAction } = deps;

  return [
    {
      key: 'order',
      header: 'سفارش',
      role: 'title',
      render: (item, index) => (
        <div className="min-w-0 space-y-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-xs tabular-nums text-muted-foreground">
              {(index + 1 + (page - 1) * 50).toLocaleString('fa-IR')}
            </span>
            <span className="break-all font-bold tabular-nums">{item.orderId}</span>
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
          </div>
          <p className="text-xs text-muted-foreground">
            ثبت {dateFormatter.format(new Date(item.createdAt))} — بروزرسانی{' '}
            {dateFormatter.format(new Date(item.updatedAt))}
          </p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'گیرنده',
      render: (item) => (
        <div className="min-w-0 space-y-1">
          <p className="break-words font-medium">{item.customerName || '—'}</p>
          <p dir="ltr" className="text-start text-xs font-medium tabular-nums text-muted-foreground">
            {item.customerPhone || '—'}
          </p>
          <p className="break-words text-xs text-muted-foreground">
            {[item.customerState, item.customerCity].filter(Boolean).join('، ') || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'tracking',
      header: 'رهگیری',
      role: 'wide',
      render: (item) => {
        const codes = trackingCodesOf(item);
        const statusFa = statusToFa(item.progressState) ?? statusToFa(item.orderStatus);
        const isDgk = item.serviceId === 'dgk';

        return (
          <div className="flex min-w-0 flex-col items-start gap-2">
            {item.shippingServiceName ? <p className="text-sm">{item.shippingServiceName}</p> : null}
            {codes.length === 0 ? (
              <StatusBadge
                tone={statusFa ? 'info' : 'warning'}
                label={statusFa || 'در انتظار ارسال'}
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                {codes.map((code) =>
                  isDgk ? (
                    <Link
                      key={code}
                      href={`https://www.digikala.com/order-tracking/${code}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold tabular-nums text-primary underline-offset-2 hover:underline"
                      dir="ltr"
                    >
                      {code}
                    </Link>
                  ) : (
                    <span key={code} dir="ltr" className="text-xs font-bold tabular-nums">
                      {code}
                    </span>
                  ),
                )}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'amount',
      header: 'مبلغ',
      align: 'end',
      render: (item) => (
        <span className="whitespace-nowrap text-sm font-bold tabular-nums">
          {normalizeServiceAmount(item.serviceId, item.amount)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'عملیات',
      role: 'actions',
      align: 'end',
      width: 190,
      render: (item) => (
        <div className="flex min-w-0 flex-wrap gap-1 md:justify-end">
          <Button type="button" variant="outline" size="sm" onClick={() => onCopyOne(item)}>
            کپی متن
          </Button>
          <TrackingDetailsDialog
            item={item}
            onCopy={() => onCopyOne(item)}
            onWebsiteAction={onWebsiteAction}
          />
        </div>
      ),
    },
  ];
}
