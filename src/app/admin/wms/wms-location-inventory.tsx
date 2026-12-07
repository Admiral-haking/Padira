'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useState } from 'react';
import {
  TableContainer,
  Chip,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';

type Balance = {
  _id: string;
  warehouseCode: string;
  binCode: string;
  title?: string;
  sku?: string;
  barcode?: string;
  lotNo?: string;
  serialNo?: string;
  ownerCode?: string;
  expiresAt?: string;
  status: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
};

type BalanceResponse = {
  items: Balance[];
  total: number;
};

const numberFormatter = new Intl.NumberFormat('fa-IR');
const statusOptions = [
  { value: 'all', label: 'همه وضعیت‌ها' },
  { value: 'available', label: 'قابل استفاده' },
  { value: 'reserved', label: 'رزرو شده' },
  { value: 'blocked', label: 'مسدود' },
  { value: 'damaged', label: 'آسیب‌دیده' },
  { value: 'qc-hold', label: 'در کنترل کیفیت' },
  { value: 'in-transit', label: 'در مسیر' },
];

export default function WmsLocationInventory() {
  const [data, setData] = useState<BalanceResponse | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);

  const url = useMemo(() => {
    const params = new URLSearchParams({ limit: '30', status });
    if (q.trim()) params.set('q', q.trim());
    return `/api/admin/wms/balances?${params.toString()}`;
  }, [q, status]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const response = await axiosRequest(url, { credentials: 'include' });
        const payload = await response.json();
        if (response.ok) setData(payload);
      } finally {
        setLoading(false);
      }
    }
    void load();
    window.addEventListener('wms-balances-refresh', load);
    return () => window.removeEventListener('wms-balances-refresh', load);
  }, [url]);

  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Stack spacing={2} sx={{ p: 2 }}>
        <Typography variant="h6" fontWeight={900}>
          موجودی مکانی، سریال و لات
        </Typography>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
          <TextField
            label="جستجوی bin، SKU، بارکد، lot، serial یا مالک"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            fullWidth
          />
          <TextField
            select
            label="وضعیت"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            sx={{ minWidth: 190 }}
          >
            {statusOptions.map((item) => (
              <MenuItem key={item.value} value={item.value}>
                {item.label}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </Stack>
      {loading && <LinearProgress />}
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>مکان</TableCell>
              <TableCell>کالا</TableCell>
              <TableCell>Lot / Serial</TableCell>
              <TableCell>مالک</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell>موجودی</TableCell>
              <TableCell>رزرو</TableCell>
              <TableCell>قابل استفاده</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(data?.items ?? []).map((item) => (
              <TableRow key={item._id} hover>
                <TableCell>
                  {item.warehouseCode} / {item.binCode}
                </TableCell>
                <TableCell>
                  <Typography fontWeight={800}>{item.title || item.sku || '-'}</Typography>
                  <Typography color="text.secondary" variant="body2">
                    {item.barcode || '-'}
                  </Typography>
                </TableCell>
                <TableCell>
                  {item.lotNo || '-'} / {item.serialNo || '-'}
                </TableCell>
                <TableCell>{item.ownerCode || 'OWN'}</TableCell>
                <TableCell>
                  <Chip
                    label={
                      statusOptions.find((statusItem) => statusItem.value === item.status)?.label ??
                      item.status
                    }
                    size="small"
                  />
                </TableCell>
                <TableCell>{numberFormatter.format(item.quantity)}</TableCell>
                <TableCell>{numberFormatter.format(item.reservedQuantity)}</TableCell>
                <TableCell>{numberFormatter.format(item.availableQuantity)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}
