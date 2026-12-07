'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  TableContainer,
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Pagination,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { DownloadRounded, NotificationsActiveRounded, SendRounded } from '@mui/icons-material';
import { toast } from 'sonner';
import { useUrlNumberState, useUrlStringState } from '@/hooks/use-url-list-state';
import { axiosRequest, requestJson } from '@/utils/axios-request';
import {
  FILTERS,
  KIND_LABEL,
  STATUS_COLOR,
  STATUS_LABEL,
  formatStockNotificationDate,
  type ListResponse,
  type StatusFilter,
  type StockNotificationItem,
} from './stock-notifications-model';

export default function StockNotificationsView() {
  const [status, setStatus] = useUrlStringState<StatusFilter>('status', {
    defaultValue: 'pending',
    validate: (value): value is StatusFilter =>
      value === 'all' || value === 'pending' || value === 'notified' || value === 'cancelled',
  });
  const [page, setPage] = useUrlNumberState('page');
  const [data, setData] = useState<ListResponse['data']>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sendingId, setSendingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '25' });
    if (status !== 'all') params.set('status', status);
    const result = await requestJson<ListResponse>(
      `/api/admin/stock-notifications?${params.toString()}`,
      { credentials: 'include' },
    );
    if (result.error || !result.data) {
      setError('بارگیری فهرست ناموفق بود.');
      setData(undefined);
    } else {
      setData(result.data);
    }
    setLoading(false);
  }, [page, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const exportCsv = useCallback(() => {
    const params = new URLSearchParams({ export: 'csv' });
    if (status !== 'all') params.set('status', status);
    window.open(`/api/admin/stock-notifications?${params.toString()}`, '_blank');
  }, [status]);

  const sendForProduct = useCallback(
    async (item: StockNotificationItem) => {
      setSendingId(item._id);
      const response = await axiosRequest('/api/admin/stock-notifications', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: item.productId }),
      });
      setSendingId('');
      if (response.ok) {
        const body = (await response.json().catch(() => null)) as {
          data?: { notified?: number };
        } | null;
        toast.success(`${(body?.data?.notified ?? 0).toLocaleString('fa-IR')} پیامک ارسال شد`);
        void load();
      } else {
        toast.error('ارسال ناموفق بود. قالب پیامک را بررسی کنید.');
      }
    },
    [load],
  );

  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
      <Stack spacing={2.5}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <NotificationsActiveRounded color="secondary" />
          <Typography component="h1" variant="h6" fontWeight={800}>
            درخواست‌های اطلاع موجودی
          </Typography>
          {data ? (
            <Chip
              label={`${data.pendingTotal.toLocaleString('fa-IR')} در انتظار`}
              color="warning"
              size="small"
              sx={{ fontWeight: 700 }}
            />
          ) : null}
          <Box sx={{ flexGrow: 1 }} />
          <Button
            variant="outlined"
            size="small"
            startIcon={<DownloadRounded />}
            onClick={exportCsv}
            disabled={!data || data.total === 0}
          >
            خروجی CSV
          </Button>
        </Stack>

        <ToggleButtonGroup
          value={status}
          exclusive
          size="small"
          onChange={(_event, value: StatusFilter | null) => {
            if (value) {
              setStatus(value);
              setPage(1);
            }
          }}
        >
          {FILTERS.map((filter) => (
            <ToggleButton key={filter.value} value={filter.value}>
              {filter.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>

        {error ? <Alert severity="error">{error}</Alert> : null}

        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          {loading ? (
            <Box sx={{ p: 6, display: 'grid', placeItems: 'center' }}>
              <CircularProgress />
            </Box>
          ) : !data || data.items.length === 0 ? (
            <Box sx={{ p: 6, textAlign: 'center', color: 'text.secondary' }}>
              <Typography variant="body2">درخواستی برای نمایش وجود ندارد.</Typography>
            </Box>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>کالا</TableCell>
                    <TableCell>نوع</TableCell>
                    <TableCell>قیمت هدف</TableCell>
                    <TableCell>وضعیت</TableCell>
                    <TableCell>تاریخ درخواست</TableCell>
                    <TableCell>تاریخ اطلاع</TableCell>
                    <TableCell align="center">اقدام</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.items.map((item) => (
                    <TableRow key={item._id} hover>
                      <TableCell>{item.productTitle || item.productSlug}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          variant="outlined"
                          label={KIND_LABEL[item.kind === 'price_drop' ? 'price_drop' : 'stock']}
                        />
                      </TableCell>
                      <TableCell dir="ltr" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {item.phone}
                      </TableCell>
                      <TableCell>
                        {item.kind === 'price_drop' && item.targetPrice
                          ? `${item.targetPrice.toLocaleString('fa-IR')} تومان`
                          : '—'}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={STATUS_LABEL[item.status]}
                          color={STATUS_COLOR[item.status]}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>{formatStockNotificationDate(item.createdAt)}</TableCell>
                      <TableCell>{formatStockNotificationDate(item.notifiedAt)}</TableCell>
                      <TableCell align="center">
                        {item.status === 'pending' ? (
                          <Button
                            size="small"
                            variant="text"
                            color="secondary"
                            startIcon={<SendRounded sx={{ fontSize: 16 }} />}
                            disabled={sendingId === item._id}
                            onClick={() => void sendForProduct(item)}
                          >
                            {sendingId === item._id ? 'در حال ارسال…' : 'ارسال این کالا'}
                          </Button>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>

        {pageCount > 1 ? (
          <Stack alignItems="center">
            <Pagination
              count={pageCount}
              page={page}
              onChange={(_event, value) => setPage(value)}
              color="secondary"
            />
          </Stack>
        ) : null}
      </Stack>
    </Container>
  );
}
