'use client';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  IconButton,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import MonetizationOnRoundedIcon from '@mui/icons-material/MonetizationOnRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import AccountBalanceWalletRoundedIcon from '@mui/icons-material/AccountBalanceWalletRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import { useEffect, useRef, useState } from 'react';
import { RefreshButton } from '@/components/refresh';
import {
  exportCsv,
  toman,
  n,
  callProxy,
  pickFinancialAmount,
  type InvoiceRow,
} from '../insight-helpers';
import { KpiCard } from '../insight-components';
import InvoiceDetailsDialog from './InvoiceDetailsDialog';
import TransactionsPanel from './TransactionsPanel';
import SellerInvoicesPanel from './SellerInvoicesPanel';

import type { useAccountingTabController } from './AccountingTab.accounting-tab-controller';

type Model = ReturnType<typeof useAccountingTabController>;

export function renderAccountingTab(model: Model) {
  const {
    vendorId,
    invoices,
    setInvoices,
    walletBalance,
    setWalletBalance,
    summary,
    setSummary,
    payouts,
    setPayouts,
    overview,
    setOverview,
    sourceErrors,
    setSourceErrors,
    loading,
    setLoading,
    error,
    setError,
    selectedInvoice,
    setSelectedInvoice,
    abortRef,
    load,
    totalInvoices,
  } = model;
  if (loading && !invoices.length) {
    return (
      <Stack spacing={1}>
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} height={64} sx={{ borderRadius: 1 }} />
        ))}
      </Stack>
    );
  }

  return (
    <Box>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        gap={1}
        sx={{ mb: 2 }}
      >
        <Typography variant="subtitle2" color="text.secondary">
          گزارش مالی، صورتحساب‌ها و کیف پول
        </Typography>
        <RefreshButton disabled={loading} onClick={load} />
      </Stack>

      {error && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          sx={{
            mb: 2,
            p: 2,
            border: 1,
            borderColor: 'error.light',
            borderRadius: 2,
            bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.08)',
          }}
        >
          <Typography variant="body2" color="error.main">
            {error}
          </Typography>
          <Button variant="outlined" color="error" size="small" onClick={load}>
            تلاش دوباره
          </Button>
        </Stack>
      )}

      {/* Financial KPIs — sourced from GET /finance/transactions/summary */}
      <Stack direction="row" gap={1.5} flexWrap="wrap" sx={{ mb: 3 }}>
        <KpiCard
          title="در انتظار تسویه"
          value={summary?.pending?.amount != null ? `${toman(summary.pending.amount)} ت` : '—'}
          icon={<MonetizationOnRoundedIcon />}
          color="warning.main"
        />
        <KpiCard
          title="پذیرفته‌شده"
          value={summary?.accepted?.amount != null ? `${toman(summary.accepted.amount)} ت` : '—'}
          icon={<MonetizationOnRoundedIcon />}
          color="info.main"
        />
        <KpiCard
          title="آزادشده"
          value={summary?.released?.amount != null ? `${toman(summary.released.amount)} ت` : '—'}
          icon={<MonetizationOnRoundedIcon />}
          color="success.main"
        />
        <KpiCard
          title="تسویه‌شده (ماه جاری)"
          value={summary?.paid?.amount != null ? `${toman(summary.paid.amount)} ت` : '—'}
          icon={<ReceiptLongRoundedIcon />}
          color="success.main"
        />
        <KpiCard
          title="تسویه بعدی"
          value={
            summary?.next_settlement_date ? String(summary.next_settlement_date).slice(0, 10) : '—'
          }
          icon={<ReceiptLongRoundedIcon />}
          color="info.main"
        />
        <KpiCard
          title="کیف پول مرسولات"
          value={walletBalance != null ? `${toman(walletBalance)} ت` : '—'}
          icon={<AccountBalanceWalletRoundedIcon />}
          color="primary.main"
        />
        <KpiCard
          title="مجموع صورتحساب‌ها"
          value={`${toman(totalInvoices)} ت`}
          icon={<MonetizationOnRoundedIcon />}
          color="success.main"
        />
        <KpiCard
          title="تعداد صورتحساب"
          value={n(invoices.length)}
          icon={<ReceiptLongRoundedIcon />}
          color="info.main"
        />
      </Stack>

      {(overview?.sales?.total_amount != null || overview?.sales_returns?.total_amount != null) && (
        <Card variant="outlined" sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
              گزارش فروش ۳۰ روز گذشته
            </Typography>
            <Stack direction="row" gap={3} flexWrap="wrap">
              <Typography variant="body2">
                فروش: {toman(overview?.sales?.total_amount ?? 0)} تومان
              </Typography>
              <Typography variant="body2" color="error.main">
                برگشتی: {toman(overview?.sales_returns?.total_amount ?? 0)} تومان
              </Typography>
            </Stack>
          </CardContent>
        </Card>
      )}

      {Object.keys(sourceErrors).length > 0 && (
        <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mb: 2 }}>
          {Object.entries(sourceErrors).map(([source, message]) => (
            <Chip
              key={source}
              size="small"
              color="warning"
              variant="outlined"
              label={`${source}: ${message}`}
            />
          ))}
        </Stack>
      )}

      {/* Payouts — GET /finance/payouts */}
      {payouts.length > 0 && (
        <Card variant="outlined" sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
              تسویه‌ها
            </Typography>
            <Stack spacing={0} divider={<Divider />}>
              {payouts.map((p, i) => (
                <Stack
                  key={String(p.id ?? i)}
                  direction="row"
                  gap={1.5}
                  alignItems="center"
                  sx={{ py: 1 }}
                >
                  <Stack flex={1} minWidth={0} spacing={0.2}>
                    <Typography variant="body2" fontWeight={600}>
                      تسویه {p.id ?? i + 1}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {String(p.payout_date ?? p.suggested_payout_at ?? '').slice(0, 10)}
                      {p.tracking_code ? ` — کد پیگیری: ${p.tracking_code}` : ''}
                    </Typography>
                  </Stack>
                  {p.status && <Chip size="small" variant="outlined" label={p.status} />}
                  <Typography variant="body2" fontWeight={700} color="success.main">
                    {toman(p.amount ?? 0)} ت
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </CardContent>
        </Card>
      )}

      {/* Invoices */}
      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ mb: 1.5 }}
          >
            <Stack direction="row" gap={1} alignItems="center">
              <ReceiptLongRoundedIcon color="primary" fontSize="small" />
              <Typography variant="subtitle2" fontWeight={700}>
                صورتحساب‌های فروشنده
              </Typography>
            </Stack>
            <Button
              size="small"
              variant="outlined"
              startIcon={<DownloadRoundedIcon fontSize="small" />}
              disabled={!invoices.length}
              onClick={() =>
                exportCsv(
                  'sourat-hesab',
                  invoices.map((it) => ({
                    id: it.id ?? it.invoice_id,
                    start_date: String(it.start_date ?? '').slice(0, 10),
                    end_date: String(it.end_date ?? '').slice(0, 10),
                    amount: pickFinancialAmount(it),
                    status:
                      (
                        (it.settlement_status ?? it.payout_order_status) as
                          | { title?: string }
                          | undefined
                      )?.title ?? '',
                  })) as Record<string, unknown>[],
                  [
                    { key: 'id', label: 'شناسه' },
                    { key: 'start_date', label: 'از تاریخ' },
                    { key: 'end_date', label: 'تا تاریخ' },
                    { key: 'amount', label: 'مبلغ کل (ریال)' },
                    { key: 'status', label: 'وضعیت' },
                  ],
                )
              }
            >
              خروجی CSV
            </Button>
          </Stack>
          {invoices.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
              صورتحسابی یافت نشد
            </Typography>
          ) : (
            <Stack spacing={0} divider={<Divider />}>
              {invoices.map((it, i) => {
                // Digikala invoice fields: id, start_date/end_date,
                // invoice_total_amount, payout_order_status/settlement_status {key,title}.
                const invId = it.id ?? it.invoice_id ?? i + 1;
                const dateRange = [it.start_date, it.end_date]
                  .filter(Boolean)
                  .map((d) => String(d).slice(0, 10))
                  .join(' تا ');
                const statusObj = (it.settlement_status ?? it.payout_order_status) as
                  | { title?: string }
                  | undefined;
                const statusLabel =
                  statusObj?.title ?? (typeof it.status === 'string' ? it.status : undefined);
                return (
                  <Stack
                    key={String(invId)}
                    direction="row"
                    gap={1.5}
                    alignItems="center"
                    onClick={() => setSelectedInvoice(it)}
                    sx={{
                      py: 1,
                      cursor: 'pointer',
                      borderRadius: 1,
                      px: 1,
                      mx: -1,
                      '&:hover': { bgcolor: 'action.hover' },
                    }}
                  >
                    <Stack flex={1} minWidth={0} spacing={0.2}>
                      <Typography variant="body2" fontWeight={600}>
                        {`صورتحساب ${invId}`}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {dateRange || String(it.created_at ?? it.date ?? '').slice(0, 10)}
                      </Typography>
                    </Stack>
                    {statusLabel && <Chip size="small" variant="outlined" label={statusLabel} />}
                    <Typography variant="body2" fontWeight={700} color="success.main">
                      {toman(pickFinancialAmount(it))} ت
                    </Typography>
                    <Tooltip title="مشاهده جزئیات صورتحساب">
                      <IconButton size="small" color="primary">
                        <VisibilityRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                );
              })}
            </Stack>
          )}
        </CardContent>
      </Card>

      <TransactionsPanel vendorId={vendorId} />

      <SellerInvoicesPanel vendorId={vendorId} />

      <InvoiceDetailsDialog
        vendorId={vendorId}
        invoice={selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
      />
    </Box>
  );
}
