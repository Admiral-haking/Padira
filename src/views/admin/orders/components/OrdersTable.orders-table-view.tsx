'use client';
import Link from 'next/link';
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';

import AdminDataList, { type DataColumn } from '@/components/admin/data-list';
import { AdminEmptyState } from '@/components/admin/page-shell';
import StatusBadge from '@/components/admin/status-badge';
import { AdminBulkBar } from '@/components/admin/toolbars';
import { adminReadoutSx, adminFullTextSx, faToman } from '@/components/admin/admin-tokens';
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
        <Stack sx={{ gap: 0.5, minWidth: 0 }}>
          <Stack
            direction="row"
            alignItems="center"
            flexWrap="wrap"
            sx={{ gap: 0.75, minWidth: 0 }}
          >
            <Typography
              component={Link}
              href={`/admin/orders/${invoice.id}`}
              variant="subtitle2"
              sx={{
                ...adminReadoutSx,
                fontWeight: 800,
                color: 'text.primary',
                textDecoration: 'none',
                '&:hover': { textDecoration: 'underline' },
              }}
            >
              #{invoice.number}
            </Typography>
            <StatusChip status={invoice.status} />
            {invoice.appliedOfferCode ? (
              <StatusBadge tone="info" label={invoice.appliedOfferCode} icon={null} />
            ) : null}
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {formatDateTime(invoice.createdAt)}
          </Typography>
        </Stack>
      ),
    },
    {
      key: 'customer',
      header: 'مشتری',
      render: (invoice) => (
        <Stack sx={{ gap: 0.25, minWidth: 0 }}>
          <Typography variant="body2" sx={adminFullTextSx}>
            {invoice.customerName || 'مشخص نشده'}
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            dir="ltr"
            sx={{ ...adminReadoutSx, fontWeight: 500, textAlign: 'start' }}
          >
            {invoice.customerPhone || '—'}
          </Typography>
        </Stack>
      ),
    },
    {
      key: 'total',
      header: 'مبلغ',
      render: (invoice) => (
        <Typography variant="body2" sx={{ ...adminReadoutSx, whiteSpace: 'nowrap' }}>
          {faToman(invoice.grandTotal)}
        </Typography>
      ),
    },
    {
      key: 'payment',
      header: 'پرداخت',
      render: (invoice) => {
        const paymentStatusLabel = getPaymentStatusLabel(invoice.paymentStatus);
        return (
          <Stack sx={{ gap: 0.5, minWidth: 0, alignItems: 'flex-start' }}>
            <Typography variant="body2" sx={adminFullTextSx}>
              {getPaymentMethodLabel(invoice.paymentMethod)}
            </Typography>
            {paymentStatusLabel ? (
              <StatusBadge
                tone={getPaymentStatusTone(invoice.paymentStatus)}
                label={paymentStatusLabel}
              />
            ) : null}
            {invoice.paymentMethod === 'torob' && invoice.paymentSettledAt ? (
              <StatusBadge tone="success" label="تسویه شد" />
            ) : null}
          </Stack>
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
          <Stack sx={{ gap: 0.5, minWidth: 0, alignItems: 'flex-start' }}>
            <StatusBadge tone={getOrderFlowTone(flow?.issueLevel)} label={title} title={title} />
            {flow?.source === 'marketplace' ? (
              <Typography variant="caption" color="text.secondary">
                {flow.storefrontLabel} · مارکت‌پلیس
              </Typography>
            ) : (
              <Typography variant="caption" color="text.secondary">
                {flow?.storefrontLabel ?? 'فروشگاه نامشخص'}
              </Typography>
            )}
            <Typography
              variant="caption"
              color={flow?.issue ? 'warning.main' : 'text.secondary'}
              sx={adminFullTextSx}
            >
              {detail}
            </Typography>
          </Stack>
        );
      },
    },
    {
      key: 'updated',
      header: 'آخرین به‌روزرسانی',
      role: 'meta',
      render: (invoice) => (
        <Typography variant="caption" color="text.secondary">
          {formatDateTime(invoice.orderFlow?.lastUpdatedAt ?? invoice.updatedAt)}
        </Typography>
      ),
    },
    {
      key: 'actions',
      header: 'عملیات',
      role: 'actions',
      align: 'end',
      width: 132,
      render: (invoice) => (
        <Stack
          direction="row"
          alignItems="center"
          sx={{ gap: 0.5, justifyContent: { xs: 'flex-start', md: 'flex-end' } }}
        >
          {invoice.torobCanSettle ? (
            <TorobSettleButton invoiceId={invoice.id} onSettled={model.onRefresh} />
          ) : null}
          <Tooltip title="کپی متن ارسال">
            <IconButton
              size="small"
              onClick={(event) => model.handleCopy(invoice, event)}
              aria-label={`کپی متن ارسال سفارش ${invoice.number}`}
            >
              <ContentCopyRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            LinkComponent={Link}
            href={`/admin/orders/${invoice.id}`}
            endIcon={<OpenInNewRoundedIcon fontSize="small" />}
            sx={{ flex: { xs: 1, md: 'none' } }}
          >
            نمایش سفارش
          </Button>
        </Stack>
      ),
    },
  ];
}

export function renderOrdersTable(model: Model, loading = false) {
  const { invoices, page, pages, selectedIds, holooBusy, selectedVisibleCount } = model;
  const selectableIds = invoices.map((invoice) => invoice.id);

  return (
    <Stack sx={{ gap: 1.5, minWidth: 0 }}>
      <AdminBulkBar
        count={selectedVisibleCount}
        noun="سفارش"
        onClear={() => model.setSelectedIds(new Set())}
      >
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<ContentCopyRoundedIcon />}
          onClick={model.handleCopySelected}
          disabled={holooBusy}
        >
          کپی متن ارسال
        </Button>
        <Button
          size="small"
          variant="contained"
          color="secondary"
          onClick={model.handleSendSelectedToHoloo}
          disabled={holooBusy}
          startIcon={
            holooBusy ? <CircularProgress size={14} color="inherit" /> : <ReceiptLongRoundedIcon />
          }
        >
          ارسال به هلو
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
            icon={<ReceiptLongRoundedIcon fontSize="inherit" />}
            title="سفارشی برای نمایش وجود ندارد"
            description="فیلتر وضعیت را بردارید یا عبارت جست‌وجو را کوتاه‌تر کنید."
          />
        }
        footer={
          pages > 1 ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', overflowX: 'auto' }}>
              <AppPagination page={page} pages={pages} />
            </Box>
          ) : undefined
        }
      />
    </Stack>
  );
}
