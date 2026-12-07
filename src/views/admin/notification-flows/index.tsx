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
import { DownloadRounded, HubRounded } from '@mui/icons-material';
import { useUrlNumberState, useUrlStringState } from '@/hooks/use-url-list-state';
import { requestJson } from '@/utils/axios-request';

type StatusFilter = 'all' | 'sent' | 'skipped' | 'failed';
type EventFilter = 'all' | 'order_confirmation' | 'shipment_tracking' | 'review_request';

type NotificationFlowItem = {
  _id: string;
  event: 'order_confirmation' | 'shipment_tracking' | 'review_request';
  channel: 'sms';
  status: 'sent' | 'skipped' | 'failed';
  recipient?: string;
  entityType?: string;
  entityId?: string;
  dedupeKey?: string;
  reason?: string;
  createdAt: string;
};

type ListResponse = {
  data?: {
    items: NotificationFlowItem[];
    total: number;
    page: number;
    limit: number;
    sentTotal: number;
    failedTotal: number;
  };
  error?: string;
};

const STATUS_LABEL: Record<NotificationFlowItem['status'], string> = {
  sent: 'ارسال شد',
  skipped: 'رد شد',
  failed: 'ناموفق',
};

const STATUS_COLOR: Record<NotificationFlowItem['status'], 'success' | 'warning' | 'error'> = {
  sent: 'success',
  skipped: 'warning',
  failed: 'error',
};

const EVENT_LABEL: Record<NotificationFlowItem['event'], string> = {
  order_confirmation: 'تایید سفارش',
  shipment_tracking: 'رهگیری ارسال',
  review_request: 'دعوت نظر',
};

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'همه' },
  { value: 'sent', label: 'ارسال شد' },
  { value: 'skipped', label: 'رد شد' },
  { value: 'failed', label: 'ناموفق' },
];

const EVENT_FILTERS: { value: EventFilter; label: string }[] = [
  { value: 'all', label: 'همه رویدادها' },
  { value: 'order_confirmation', label: 'تایید سفارش' },
  { value: 'shipment_tracking', label: 'رهگیری ارسال' },
  { value: 'review_request', label: 'دعوت نظر' },
];

function formatDate(value?: string | null): string {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short', timeStyle: 'short' }).format(
      new Date(value),
    );
  } catch {
    return '—';
  }
}

export default function NotificationFlowsView() {
  const [status, setStatus] = useUrlStringState<StatusFilter>('status', {
    defaultValue: 'all',
    validate: (value): value is StatusFilter =>
      value === 'all' || value === 'sent' || value === 'skipped' || value === 'failed',
  });
  const [event, setEvent] = useUrlStringState<EventFilter>('event', {
    defaultValue: 'all',
    validate: (value): value is EventFilter =>
      value === 'all' ||
      value === 'order_confirmation' ||
      value === 'shipment_tracking' ||
      value === 'review_request',
  });
  const [page, setPage] = useUrlNumberState('page');
  const [data, setData] = useState<ListResponse['data']>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '25' });
    if (status !== 'all') params.set('status', status);
    if (event !== 'all') params.set('event', event);
    const result = await requestJson<ListResponse>(
      `/api/admin/notification-flows?${params.toString()}`,
      { credentials: 'include' },
    );
    if (result.error || !result.data) {
      setError('بارگیری فهرست فلوهای اعلان ناموفق بود.');
      setData(undefined);
    } else {
      setData(result.data);
    }
    setLoading(false);
  }, [page, status, event]);

  useEffect(() => {
    void load();
  }, [load]);

  const exportCsv = useCallback(() => {
    const params = new URLSearchParams({ export: 'csv' });
    if (status !== 'all') params.set('status', status);
    if (event !== 'all') params.set('event', event);
    window.open(`/api/admin/notification-flows?${params.toString()}`, '_blank');
  }, [status, event]);

  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
      <Stack spacing={2.5}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <HubRounded color="secondary" />
          <Typography component="h1" variant="h6" fontWeight={800}>
            فلوهای اعلان رفتاری
          </Typography>
          {data ? (
            <>
              <Chip
                label={`${data.sentTotal.toLocaleString('fa-IR')} ارسال موفق`}
                color="success"
                size="small"
                sx={{ fontWeight: 700 }}
              />
              <Chip
                label={`${data.failedTotal.toLocaleString('fa-IR')} ناموفق`}
                color="error"
                size="small"
                sx={{ fontWeight: 700 }}
              />
            </>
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
          value={event}
          exclusive
          size="small"
          onChange={(_event, value: EventFilter | null) => {
            if (value) {
              setEvent(value);
              setPage(1);
            }
          }}
        >
          {EVENT_FILTERS.map((filter) => (
            <ToggleButton key={filter.value} value={filter.value}>
              {filter.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>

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
          {STATUS_FILTERS.map((filter) => (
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
              <Typography variant="body2">فلوئی برای نمایش وجود ندارد.</Typography>
            </Box>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>رویداد</TableCell>
                    <TableCell>کانال</TableCell>
                    <TableCell>گیرنده</TableCell>
                    <TableCell>وضعیت</TableCell>
                    <TableCell>علت/پیام</TableCell>
                    <TableCell>موجودیت</TableCell>
                    <TableCell>زمان</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.items.map((item) => (
                    <TableRow key={item._id} hover>
                      <TableCell>{EVENT_LABEL[item.event]}</TableCell>
                      <TableCell>{item.channel.toUpperCase()}</TableCell>
                      <TableCell dir="ltr">{item.recipient || '—'}</TableCell>
                      <TableCell>
                        <Chip
                          label={STATUS_LABEL[item.status]}
                          color={STATUS_COLOR[item.status]}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>{item.reason || '—'}</TableCell>
                      <TableCell>
                        <Stack spacing={0.25}>
                          <Typography variant="body2">{item.entityType || '—'}</Typography>
                          <Typography variant="caption" color="text.secondary" dir="ltr">
                            {item.entityId || '—'}
                          </Typography>
                        </Stack>
                      </TableCell>
                      <TableCell>{formatDate(item.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>

        {data && pageCount > 1 ? (
          <Stack direction="row" justifyContent="center">
            <Pagination
              color="primary"
              page={page}
              count={pageCount}
              onChange={(_event, value) => setPage(value)}
            />
          </Stack>
        ) : null}
      </Stack>
    </Container>
  );
}
