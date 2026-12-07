'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  TableContainer,
  Box,
  Button,
  Chip,
  Divider,
  FormControlLabel,
  LinearProgress,
  Paper,
  Skeleton,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { RefreshRounded } from '@mui/icons-material';

type InventoryItem = {
  variantId: string;
  title: string;
  sku?: string;
  barcode?: string;
  quantity: number;
  trackingUnit?: string;
  lowStock: boolean;
  lastMovement?: { type: string; quantityDelta: number; warehouseCode: string };
};

type InventoryResponse = {
  items: InventoryItem[];
  total: number;
  page: number;
  limit: number;
};

const numberFormatter = new Intl.NumberFormat('fa-IR');

export default function WmsInventoryTable({ refreshSignal = 0 }: { refreshSignal?: number }) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const reqRef = useRef(0);

  // Debounce the search box so we don't fire a request on every keystroke.
  useEffect(() => {
    const handle = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(handle);
  }, [query]);

  useEffect(() => setPage(0), [debounced, lowStockOnly, rowsPerPage]);

  const url = useMemo(() => {
    const params = new URLSearchParams({ limit: String(rowsPerPage), page: String(page + 1) });
    if (debounced) params.set('q', debounced);
    if (lowStockOnly) params.set('lowStockOnly', 'true');
    return `/api/admin/wms/inventory?${params.toString()}`;
  }, [debounced, lowStockOnly, page, rowsPerPage]);

  useEffect(() => {
    const id = ++reqRef.current;
    setLoading(true);
    axiosRequest(url, { credentials: 'include' })
      .then((res) => res.json())
      .then((payload) => {
        if (id === reqRef.current) setData(payload);
      })
      .catch(() => undefined)
      .finally(() => {
        if (id === reqRef.current) setLoading(false);
      });
  }, [url, refreshSignal]);

  const items = data?.items ?? [];

  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={2}
        alignItems={{ xs: 'stretch', md: 'center' }}
        justifyContent="space-between"
        sx={{ p: 2 }}
      >
        <TextField
          label="جستجوی کالا، SKU یا بارکد"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          sx={{ minWidth: { md: 360 } }}
        />
        <Stack direction="row" spacing={1} alignItems="center">
          <FormControlLabel
            control={
              <Switch
                checked={lowStockOnly}
                onChange={(event) => setLowStockOnly(event.target.checked)}
              />
            }
            label="فقط کمبود موجودی"
          />
          <Button
            startIcon={<RefreshRounded />}
            onClick={() => setData((d) => (d ? { ...d } : d))}
            disabled={loading}
          >
            بروزرسانی
          </Button>
        </Stack>
      </Stack>
      {loading && <LinearProgress />}
      <Divider />
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>کالا</TableCell>
              <TableCell>SKU</TableCell>
              <TableCell>بارکد</TableCell>
              <TableCell>موجودی</TableCell>
              <TableCell>آخرین حرکت</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading && !items.length
              ? Array.from({ length: 5 }).map((_, index) => (
                  <TableRow key={`skeleton-${index}`}>
                    <TableCell colSpan={5}>
                      <Skeleton height={28} />
                    </TableCell>
                  </TableRow>
                ))
              : items.map((item) => (
                  <TableRow key={item.variantId} hover>
                    <TableCell>
                      <Stack spacing={0.75}>
                        <Typography fontWeight={800}>{item.title}</Typography>
                        {item.lowStock && (
                          <Chip color="warning" label="کمبود موجودی" size="small" />
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell>{item.sku || '-'}</TableCell>
                    <TableCell>{item.barcode || '-'}</TableCell>
                    <TableCell>
                      <Typography fontWeight={900}>
                        {numberFormatter.format(item.quantity)} {item.trackingUnit || ''}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {item.lastMovement
                        ? `${item.lastMovement.type} / ${numberFormatter.format(item.lastMovement.quantityDelta)} / ${item.lastMovement.warehouseCode}`
                        : '-'}
                    </TableCell>
                  </TableRow>
                ))}
            {!loading && items.length === 0 && (
              <TableRow>
                <TableCell colSpan={5}>
                  <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
                    موردی برای نمایش پیدا نشد.
                  </Box>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={data?.total ?? 0}
        page={page}
        onPageChange={(_, next) => setPage(next)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(event) => setRowsPerPage(parseInt(event.target.value, 10))}
        rowsPerPageOptions={[10, 25, 50, 100]}
        labelRowsPerPage="در هر صفحه"
      />
    </Paper>
  );
}
