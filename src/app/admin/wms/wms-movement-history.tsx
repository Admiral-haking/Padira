'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useState } from 'react';
import {
  TableContainer,
  Chip,
  Divider,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { HistoryRounded } from '@mui/icons-material';

type Movement = {
  _id: string;
  type: string;
  sku?: string;
  barcode?: string;
  warehouseCode: string;
  binCode?: string;
  quantityDelta: number;
  quantityAfter: number;
  createdAt: string;
};

const numberFormatter = new Intl.NumberFormat('fa-IR');
const typeLabels: Record<string, string> = {
  receipt: 'ورود',
  shipment: 'خروج',
  adjustment: 'تعدیل',
  rollback: 'برگشت',
};
const typeColor: Record<string, 'success' | 'error' | 'warning' | 'default'> = {
  receipt: 'success',
  shipment: 'error',
  adjustment: 'warning',
  rollback: 'default',
};

export default function WmsMovementHistory() {
  const [type, setType] = useState('all');
  const [barcode, setBarcode] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [data, setData] = useState<{ data: Movement[]; meta: { total: number } } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => setPage(0), [type, barcode, rowsPerPage]);

  const url = useMemo(() => {
    const params = new URLSearchParams({ limit: String(rowsPerPage), page: String(page + 1) });
    if (type !== 'all') params.set('type', type);
    if (barcode.trim()) params.set('barcode', barcode.trim());
    return `/api/admin/wms/movements?${params.toString()}`;
  }, [type, barcode, page, rowsPerPage]);

  useEffect(() => {
    setLoading(true);
    axiosRequest(url, { credentials: 'include' })
      .then((r) => r.json())
      .then(setData)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [url]);

  const rows = data?.data ?? [];

  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={2}
        alignItems={{ md: 'center' }}
        sx={{ p: 2 }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center" flex={1}>
          <HistoryRounded color="primary" />
          <Typography variant="h6" fontWeight={900}>
            تاریخچه حرکات موجودی
          </Typography>
        </Stack>
        <TextField
          select
          size="small"
          label="نوع"
          value={type}
          onChange={(e) => setType(e.target.value)}
          sx={{ minWidth: 140 }}
        >
          <MenuItem value="all">همه</MenuItem>
          <MenuItem value="receipt">ورود</MenuItem>
          <MenuItem value="shipment">خروج</MenuItem>
          <MenuItem value="adjustment">تعدیل</MenuItem>
          <MenuItem value="rollback">برگشت</MenuItem>
        </TextField>
        <TextField
          size="small"
          label="بارکد"
          value={barcode}
          onChange={(e) => setBarcode(e.target.value)}
        />
      </Stack>
      {loading && <LinearProgress />}
      <Divider />
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>تاریخ</TableCell>
              <TableCell>نوع</TableCell>
              <TableCell>SKU/بارکد</TableCell>
              <TableCell>مکان</TableCell>
              <TableCell>تغییر</TableCell>
              <TableCell>موجودی پس از</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((m) => (
              <TableRow key={m._id} hover>
                <TableCell>{new Date(m.createdAt).toLocaleString('fa-IR')}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    color={typeColor[m.type] ?? 'default'}
                    label={typeLabels[m.type] ?? m.type}
                  />
                </TableCell>
                <TableCell>{m.sku || m.barcode || '-'}</TableCell>
                <TableCell>
                  {[m.warehouseCode, m.binCode].filter(Boolean).join(' / ') || '-'}
                </TableCell>
                <TableCell
                  sx={{
                    color: m.quantityDelta >= 0 ? 'success.main' : 'error.main',
                    fontWeight: 800,
                  }}
                >
                  {m.quantityDelta >= 0 ? '+' : ''}
                  {numberFormatter.format(m.quantityDelta)}
                </TableCell>
                <TableCell>{numberFormatter.format(m.quantityAfter)}</TableCell>
              </TableRow>
            ))}
            {!loading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                  حرکتی ثبت نشده است.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={data?.meta?.total ?? 0}
        page={page}
        onPageChange={(_, next) => setPage(next)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(e) => setRowsPerPage(parseInt(e.target.value, 10))}
        rowsPerPageOptions={[10, 25, 50, 100]}
        labelRowsPerPage="در هر صفحه"
      />
    </Paper>
  );
}
