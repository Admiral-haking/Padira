'use client';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Copy, ExternalLink, ReceiptText } from 'lucide-react';

import AdminDataList, { type DataColumn } from '@/components/admin/data-list';
import { AdminEmptyState } from '@/components/admin/page-shell';
import StatusBadge from '@/components/admin/status-badge';
import { AdminBulkBar } from '@/components/admin/toolbars';
import { faToman } from '@/components/admin/admin-tokens';
import AppPagination from '@/components/search/pagination';

import { PROGRESS_LABELS } from '../constants';
import StatusChip from './StatusChip';
import {
  formatDateTime,
  getPaymentStatusLabel,
  getPaymentStatusTone,
  getPaymentMethodLabel,
  getProgressDate,
  getOrderFlowTone,
  type OrdersTableInvoice,
} from './orders-table-helpers';
import { TorobSettleButton } from './OrdersTable';

import type { useOrdersTableController } from './OrdersTable.orders-table-controller';

type Model = ReturnType<typeof useOrdersTableController>;

function buildColumns(model: Model): DataColumn<OrdersTableInvoice>[] {
  return [
    {
      key: 'order',
      header: 'سفارش',
      role: 'title',
      render: (invoice) => (
        <div className="min-w-0 space-y-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Link
              href={`/admin/orders/${invoice.id}`}
              className="font-extrabold tabular-nums text-foreground hover:underline"
            >
              #{invoice.number}
            </Link>
            <StatusChip status={invoice.status} />
            {invoice.appliedOfferCode ? (
              <StatusBadge tone="info" label={invoice.appliedOfferCode} icon={null} />
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">{formatDateTime(invoice.createdAt)}</p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'مشتری',
      render: (invoice) => (
        <div className="min-w-0 space-y-1">
          <p className="break-words text-sm">{invoice.customerName || 'مشخص نشده'}</p>
          <p className="text-start text-xs tabular-nums text-muted-foreground" dir="ltr">
            {invoice.customerPhone || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'مبلغ',
      render: (invoice) => (
        <span className="whitespace-nowrap text-sm font-extrabold tabular-nums">
          {faToman(invoice.grandTotal)}
        </span>
      ),
    },
    {
      key: 'payment',
      header: 'پرداخت',
      render: (invoice) => {
        const paymentStatusLabel = getPaymentStatusLabel(invoice.paymentStatus);
        return (
          <div className="min-w-0 space-y-1">
            <p className="break-words text-sm">{getPaymentMethodLabel(invoice.paymentMethod)}</p>
            {paymentStatusLabel ? (
              <StatusBadge
                tone={getPaymentStatusTone(invoice.paymentStatus)}
                label={paymentStatusLabel}
              />
            ) : null}
            {invoice.paymentMethod === 'torob' && invoice.paymentSettledAt ? (
              <StatusBadge tone="success" label="تسویه شد" />
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'flow',
      header: 'جریان سفارش',
      render: (invoice) => {
        const flow = invoice.orderFlow;
        const progressLabel = invoice.progressState
          ? PROGRESS_LABELS[invoice.progressState].title
          : 'ثبت نشده';
        const title = flow ? `${flow.serviceLabel}: ${flow.statusLabel}` : progressLabel;
        const detail =
          flow?.issue ??
          (flow?.trackingCode
            ? `رهگیری: ${flow.trackingCode}`
            : (flow?.shippingServiceName ?? formatDateTime(getProgressDate(invoice))));
        return (
          <div className="min-w-0 space-y-1">
            <StatusBadge tone={getOrderFlowTone(flow?.issueLevel)} label={title} title={title} />
            {flow?.source === 'marketplace' ? (
              <p className="text-xs text-muted-foreground">{flow.storefrontLabel} · مارکت‌پلیس</p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {flow?.storefrontLabel ?? 'فروشگاه نامشخص'}
              </p>
            )}
            <p
              className={`break-words text-xs ${flow?.issue ? 'text-warning' : 'text-muted-foreground'}`}
            >
              {detail}
            </p>
          </div>
        );
      },
    },
    {
      key: 'updated',
      header: 'آخرین به‌روزرسانی',
      role: 'meta',
      render: (invoice) => (
        <span className="text-xs text-muted-foreground">
          {formatDateTime(invoice.orderFlow?.lastUpdatedAt ?? invoice.updatedAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'عملیات',
      role: 'actions',
      align: 'end',
      width: 132,
      render: (invoice) => (
        <div className="flex items-center justify-start gap-1 md:justify-end">
          {invoice.torobCanSettle ? (
            <TorobSettleButton invoiceId={invoice.id} onSettled={model.onRefresh} />
          ) : null}
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={(event) => model.handleCopy(invoice, event)}
            aria-label={`کپی متن ارسال سفارش ${invoice.number}`}
          >
            <Copy />
          </Button>
          <Button asChild size="sm" variant="outline" className="flex-1 md:flex-none">
            <Link href={`/admin/orders/${invoice.id}`}>
              نمایش سفارش
              <ExternalLink />
            </Link>
          </Button>
        </div>
      ),
    },
  ];
}

export function renderOrdersTable(model: Model, loading = false) {
  const { invoices, page, pages, selectedIds, selectedVisibleCount } = model;
  const selectableIds = invoices.map((invoice) => invoice.id);

  return (
    <div className="min-w-0 space-y-3">
      <AdminBulkBar
        count={selectedVisibleCount}
        noun="سفارش"
        onClear={() => model.setSelectedIds(new Set())}
      >
        <Button type="button" size="sm" variant="outline" onClick={model.handleCopySelected}>
          <Copy />
          کپی متن ارسال
        </Button>
      </AdminBulkBar>

      <AdminDataList
        columns={buildColumns(model)}
        rows={invoices}
        getRowKey={(invoice) => invoice.id}
        minWidth={1100}
        loading={loading}
        columnVisibility={model.columnVisibility}
        onColumnVisibilityChange={model.setColumnVisibility}
        caption="فهرست سفارش‌ها"
        selection={{
          selectedIds,
          selectableIds,
          onToggle: model.toggleInvoice,
          onToggleAll: model.toggleAllVisible,
          getLabel: (id) => `انتخاب سفارش ${invoices.find((i) => i.id === id)?.number ?? ''}`,
        }}
        emptyState={
          <AdminEmptyState
            icon={<ReceiptText />}
            title="سفارشی برای نمایش وجود ندارد"
            description="فیلتر وضعیت را بردارید یا عبارت جست‌وجو را کوتاه‌تر کنید."
          />
        }
        footer={
          pages > 1 ? (
            <div className="flex justify-center overflow-x-auto">
              <AppPagination page={page} pages={pages} />
            </div>
          ) : undefined
        }
      />
    </div>
  );
}
