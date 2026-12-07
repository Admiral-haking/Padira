'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  MenuItem,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { RefreshButton } from '@/components/refresh';
import { dgkGet } from '../dgk-proxy';
import { toman } from '../insight-helpers';

type SellerInvoice = {
  id?: number;
  start_date?: string;
  end_date?: string;
  final_amount?: number;
  amount_type?: string;
  tax_id?: string;
};

const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

/** `GET /finance/seller-invoices` — the monthly invoices finance issues. */
function useSellerInvoices(vendorId: string) {
  const [items, setItems] = useState<SellerInvoice[]>([]);
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    const query: Record<string, string | number> = {};
    // The spec requires month and year together, or neither.
    if (month && year) {
      query['search[month]'] = month;
      query['search[year]'] = year;
    }
    dgkGet<{ data?: { data?: { items?: SellerInvoice[] } } }>(vendorId, 'finance/seller-invoices', {
      query,
    })
      .then((json) => setItems(json?.data?.data?.items ?? []))
      .catch((err) => setError(err instanceof Error ? err.message : 'خطا در بارگیری صورتحساب‌ها'))
      .finally(() => setLoading(false));
  }, [vendorId, month, year]);

  useEffect(load, [load]);

  return { items, month, setMonth, year, setYear, loading, error, load };
}

export default function SellerInvoicesPanel({ vendorId }: { vendorId: string }) {
  const model = useSellerInvoices(vendorId);
  const filterIncomplete = Boolean(model.month) !== Boolean(model.year);

  return (
    <Card variant="outlined" sx={{ mt: 3 }}>
      <CardContent>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
          gap={1}
          sx={{ mb: 1.5 }}
        >
          <Stack>
            <Typography variant="subtitle2" fontWeight={700}>
              صورتحساب‌های مالی دیجی‌کالا
            </Typography>
            <Typography variant="caption" color="text.secondary">
              صورتحساب‌های ماهانه‌ای که تیم مالی دیجی‌کالا صادر می‌کند.
            </Typography>
          </Stack>
          <Stack direction="row" gap={1} alignItems="center">
            <TextField
              size="small"
              select
              label="ماه"
              value={model.month}
              onChange={(e) => model.setMonth(e.target.value)}
              sx={{ minWidth: 130 }}
            >
              <MenuItem value="">همه</MenuItem>
              {JALALI_MONTHS.map((label, index) => (
                <MenuItem key={label} value={index + 1}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              type="number"
              label="سال"
              value={model.year}
              onChange={(e) => model.setYear(e.target.value)}
              placeholder="۱۴۰۴"
              sx={{ width: 110 }}
            />
            <RefreshButton disabled={model.loading} onClick={model.load} />
          </Stack>
        </Stack>

        {filterIncomplete && (
          <Typography variant="caption" color="warning.main" display="block" sx={{ mb: 1 }}>
            ماه و سال باید با هم انتخاب شوند؛ تا آن زمان همهٔ صورتحساب‌ها نمایش داده می‌شود.
          </Typography>
        )}

        {model.error && (
          <Typography variant="body2" color="error.main" sx={{ mb: 2 }}>
            {model.error}
          </Typography>
        )}

        {model.loading && !model.items.length ? (
          <Stack spacing={1}>
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} height={40} />
            ))}
          </Stack>
        ) : (
          <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>شناسه</TableCell>
                  <TableCell>بازه</TableCell>
                  <TableCell>نوع مبلغ</TableCell>
                  <TableCell>شناسهٔ مالیاتی</TableCell>
                  <TableCell align="left">مبلغ نهایی (تومان)</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {model.items.map((invoice, index) => (
                  <TableRow key={`${invoice.id ?? index}`} hover>
                    <TableCell>{invoice.id ?? '—'}</TableCell>
                    <TableCell>
                      <Typography variant="caption">
                        {String(invoice.start_date ?? '').slice(0, 10)} —{' '}
                        {String(invoice.end_date ?? '').slice(0, 10)}
                      </Typography>
                    </TableCell>
                    <TableCell>{invoice.amount_type ?? '—'}</TableCell>
                    <TableCell>
                      <Typography variant="caption" fontFamily="monospace">
                        {invoice.tax_id ?? '—'}
                      </Typography>
                    </TableCell>
                    <TableCell align="left">
                      <Typography variant="body2" fontWeight={700} color="success.main">
                        {toman(invoice.final_amount ?? 0)}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
                {!model.items.length && (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                        صورتحسابی یافت نشد
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {model.items.length > 0 && (
          <Box sx={{ mt: 1 }}>
            <Button size="small" color="inherit" onClick={() => model.setMonth('')}>
              پاک‌کردن فیلتر ماه/سال
            </Button>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
