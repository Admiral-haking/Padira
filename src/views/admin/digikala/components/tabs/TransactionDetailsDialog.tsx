'use client';

import { useEffect, useState } from 'react';
import {
  Box,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  Link,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import DialogCloseButton from '../dialog-close-button';
import { dgkGet } from '../dgk-proxy';
import { toman } from '../insight-helpers';

type TransactionDetail = {
  aggregation_type?: string;
  category_label?: string;
  unique_identifier?: string | number;
  unique_identifier_tag?: string;
  status?: string;
  transaction_id?: number;
  transaction_time?: string;
  final_amount?: number;
  amount_type?: string;
  vat_sum?: number;
  discount_sum?: number;
  rejection_reason?: string;
  reason?: string;
  payout_order_tracking_code?: string;
  meta_data?: Record<string, unknown>;
  financial_details?: {
    billing_event_id?: number;
    notation_name?: string;
    title?: string;
    debit?: number;
    credit?: number;
    description?: string;
  }[];
};

function formatDate(value?: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function Row({ label, value }: { label: string; value?: string | number | null }) {
  if (value == null || value === '') return null;
  return (
    <Stack direction="row" gap={1} sx={{ py: 0.6 }}>
      <Typography variant="caption" color="text.secondary" sx={{ minWidth: 150, flexShrink: 0 }}>
        {label}
      </Typography>
      <Typography variant="body2">{String(value)}</Typography>
    </Stack>
  );
}

/** GET /finance/transactions/{transaction_id} — full breakdown of one row. */
export default function TransactionDetailsDialog({
  vendorId,
  transactionId,
  onClose,
}: {
  vendorId: string;
  transactionId: number | null;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<TransactionDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!transactionId) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    setDetail(null);
    dgkGet<{ data?: { data?: TransactionDetail } }>(
      vendorId,
      `finance/transactions/${transactionId}`,
      { signal: ctrl.signal },
    )
      .then((json) => setDetail((json?.data?.data ?? {}) as TransactionDetail))
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'خطا در بارگیری جزئیات تراکنش');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [vendorId, transactionId]);

  const meta = detail?.meta_data ?? {};
  const str = (key: string) => {
    const value = meta[key];
    return value == null ? undefined : String(value);
  };
  const productUrl = str('product_url');
  const rows = detail?.financial_details ?? [];

  return (
    <Dialog open={transactionId !== null} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        جزئیات تراکنش {transactionId ? `#${transactionId}` : ''}
        <DialogCloseButton onClose={onClose} />
      </DialogTitle>
      <DialogContent dividers>
        {loading && (
          <Stack alignItems="center" sx={{ py: 4 }}>
            <CircularProgress size={24} />
          </Stack>
        )}
        {error && (
          <Typography variant="body2" color="error.main" sx={{ py: 2 }}>
            {error}
          </Typography>
        )}
        {detail && !loading && (
          <Stack spacing={2}>
            <Stack divider={<Divider />}>
              <Row label="نوع تجمیع" value={detail.category_label ?? detail.aggregation_type} />
              <Row
                label={detail.unique_identifier_tag ?? 'شناسه'}
                value={detail.unique_identifier}
              />
              <Row label="وضعیت" value={detail.status} />
              <Row label="زمان تراکنش" value={formatDate(detail.transaction_time)} />
              <Row
                label="مبلغ نهایی"
                value={
                  detail.final_amount != null ? `${toman(detail.final_amount)} تومان` : undefined
                }
              />
              <Row label="نوع مبلغ" value={detail.amount_type} />
              <Row
                label="جمع مالیات"
                value={detail.vat_sum != null ? `${toman(detail.vat_sum)} تومان` : undefined}
              />
              <Row
                label="جمع تخفیف"
                value={
                  detail.discount_sum != null ? `${toman(detail.discount_sum)} تومان` : undefined
                }
              />
              <Row label="کد پیگیری تسویه" value={detail.payout_order_tracking_code} />
              <Row label="دلیل" value={detail.reason} />
              <Row label="دلیل رد" value={detail.rejection_reason} />
              <Row label="سریال" value={str('serial')} />
              <Row label="شناسه مرسوله" value={str('order_shipment_id')} />
              <Row label="کالا" value={str('product_title')} />
            </Stack>

            {productUrl && (
              <Link href={productUrl} target="_blank" rel="noreferrer" variant="caption">
                مشاهده کالا در دیجی‌کالا
              </Link>
            )}

            {rows.length > 0 && (
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                  ریز محاسبات
                </Typography>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>شرح</TableCell>
                      <TableCell align="left">بدهکار</TableCell>
                      <TableCell align="left">بستانکار</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((row, index) => (
                      <TableRow key={`${row.billing_event_id ?? index}`}>
                        <TableCell>
                          <Typography variant="body2">
                            {row.notation_name ?? row.title ?? '—'}
                          </Typography>
                          {row.description && (
                            <Typography variant="caption" color="text.secondary">
                              {row.description}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>{row.debit ? `${toman(row.debit)} ت` : '—'}</TableCell>
                        <TableCell>{row.credit ? `${toman(row.credit)} ت` : '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            )}

            {detail.status && (
              <Stack direction="row" gap={0.5}>
                <Chip size="small" variant="outlined" label={detail.status} />
                {detail.aggregation_type && (
                  <Chip size="small" variant="outlined" label={detail.aggregation_type} />
                )}
                {detail.final_amount != null && (
                  <Chip size="small" color="success" label={`${toman(detail.final_amount)} ت`} />
                )}
              </Stack>
            )}
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
}
