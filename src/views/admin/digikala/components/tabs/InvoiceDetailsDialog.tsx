'use client';

import {
  TableContainer,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import MonetizationOnRoundedIcon from '@mui/icons-material/MonetizationOnRounded';
import AccountBalanceWalletRoundedIcon from '@mui/icons-material/AccountBalanceWalletRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import { useEffect, useState } from 'react';

import DialogCloseButton from '../dialog-close-button';
import {
  toman,
  n,
  callProxy,
  type InvoiceRow,
  type InvoiceNotation,
  type InvoiceDetails,
} from '../insight-helpers';
import { KpiCard } from '../insight-components';

// The Digikala invoice/wallet payloads use varying amount field names, so pick
// the most relevant numeric field instead of guessing a single key (which left
// every invoice showing ۰ ت). Tax/discount/commission/fee keys are excluded so
// we don't pick a sub-amount.
export default function InvoiceDetailsDialog({
  vendorId,
  invoice,
  onClose,
}: {
  vendorId: string;
  invoice: InvoiceRow | null;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<InvoiceDetails | null>(null);
  const invId = invoice ? (invoice.id ?? invoice.invoice_id) : null;

  useEffect(() => {
    if (invId == null) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    setDetails(null);
    callProxy(vendorId, `invoices/${invId}/details`, ctrl.signal)
      .then((json) => setDetails((json?.data?.data ?? json?.data ?? {}) as InvoiceDetails))
      .catch((e) => {
        if (e?.name !== 'AbortError') setError(e?.message ?? 'خطا در بارگیری جزئیات صورتحساب');
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [vendorId, invId]);

  const notationRows: InvoiceNotation[] = details
    ? [
        ...(details.sales?.notations ?? []),
        ...(details.sales_return?.notations ?? []),
        ...(details.others?.notations ?? []),
      ]
    : [];

  return (
    <Dialog open={Boolean(invoice)} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        <Stack direction="row" alignItems="center" gap={1}>
          <ReceiptLongRoundedIcon fontSize="small" color="primary" />
          <span>جزئیات صورتحساب {invId != null ? n(Number(invId)) : ''}</span>
        </Stack>
        <DialogCloseButton onClose={onClose} />
      </DialogTitle>
      <Divider />
      <DialogContent>
        {loading && <LinearProgress sx={{ mb: 2 }} />}
        {error && (
          <Typography variant="body2" color="error.main" sx={{ py: 2 }}>
            {error}
          </Typography>
        )}
        {!loading && !error && details && (
          <Stack spacing={2}>
            <Typography variant="caption" color="text.secondary">
              دوره: {String(details.start_date ?? '').slice(0, 10)} تا{' '}
              {String(details.end_date ?? '').slice(0, 10)}
              {details.payout_order_status?.title ? ` — ${details.payout_order_status.title}` : ''}
            </Typography>

            <Stack direction="row" gap={1.5} flexWrap="wrap">
              <KpiCard
                title="کل درآمد"
                value={`${toman(Number(details.total_income ?? 0))} ت`}
                icon={<MonetizationOnRoundedIcon />}
                color="success.main"
              />
              <KpiCard
                title="مالیات بر ارزش افزوده"
                value={`${toman(Number(details.vat_amount ?? 0))} ت`}
                icon={<ReceiptLongRoundedIcon />}
                color="warning.main"
              />
              {details.cash && (
                <KpiCard
                  title={`نقدی${details.cash.status?.title ? ` — ${details.cash.status.title}` : ''}`}
                  value={`${toman(Number(details.cash.total_amount ?? 0))} ت`}
                  icon={<AccountBalanceWalletRoundedIcon />}
                  color="primary.main"
                />
              )}
              {details.credit && (
                <KpiCard
                  title={`اعتباری${details.credit.status?.title ? ` — ${details.credit.status.title}` : ''}`}
                  value={`${toman(Number(details.credit.total_amount ?? 0))} ت`}
                  icon={<AccountBalanceWalletRoundedIcon />}
                  color="info.main"
                />
              )}
            </Stack>

            {notationRows.length > 0 && (
              <Box sx={{ overflowX: 'auto' }}>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>شرح</TableCell>
                        <TableCell align="center">تعداد</TableCell>
                        <TableCell align="left">مبلغ (تومان)</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {notationRows.map((row, i) => {
                        const amount = Number(row.total_amount ?? 0);
                        return (
                          <TableRow key={`${row.id}-${i}`}>
                            <TableCell>{row.title ?? '—'}</TableCell>
                            <TableCell align="center">
                              {row.item_count != null ? n(Number(row.item_count)) : '—'}
                            </TableCell>
                            <TableCell align="left">
                              <Typography
                                variant="body2"
                                fontWeight={600}
                                color={amount < 0 ? 'error.main' : 'success.main'}
                              >
                                {toman(amount)}
                              </Typography>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            )}
          </Stack>
        )}
        {!loading && !error && details && notationRows.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
            جزئیات بیشتری برای این صورتحساب موجود نیست
          </Typography>
        )}
      </DialogContent>
      <Divider />
      <DialogActions>
        <Button onClick={onClose}>بستن</Button>
      </DialogActions>
    </Dialog>
  );
}
