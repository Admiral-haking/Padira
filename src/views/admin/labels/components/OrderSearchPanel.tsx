'use client';

import {
  Alert,
  Box,
  Button,
  Chip,
  FormControlLabel,
  IconButton,
  InputAdornment,
  LinearProgress,
  Paper,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  AddRounded,
  DoneAllRounded,
  LocalShippingRounded,
  PaymentsRounded,
  PlaylistAddRounded,
  RefreshRounded,
  SearchRounded,
} from '@mui/icons-material';

import type { OrderLabelRow } from '../labels-types';

type Props = {
  query: string;
  setQuery: (value: string) => void;
  pendingOnly: boolean;
  setPendingOnly: (value: boolean) => void;
  results: OrderLabelRow[];
  total: number;
  isLoading: boolean;
  isValidating: boolean;
  error: unknown;
  refresh: () => void;
  queuedIds: Set<string>;
  addToQueue: (order: OrderLabelRow) => void;
  addAll: (orders: OrderLabelRow[]) => void;
};

function fa(value: number) {
  return value.toLocaleString('fa-IR');
}

function OrderRow({
  order,
  queued,
  onAdd,
}: {
  order: OrderLabelRow;
  queued: boolean;
  onAdd: () => void;
}) {
  const place = [order.recipient.city, order.recipient.state].filter(Boolean).join('، ');

  return (
    <Stack
      direction="row"
      spacing={1.5}
      alignItems="center"
      sx={{
        px: 1.5,
        py: 1.25,
        borderRadius: 1.5,
        border: 1,
        borderColor: queued ? 'primary.light' : 'divider',
        bgcolor: queued ? 'action.hover' : 'background.paper',
      }}
    >
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="body2" fontWeight={800} sx={{ direction: 'ltr' }}>
            {order.number}
          </Typography>
          <Typography variant="body2" title={order.recipient.name}>
            {order.recipient.name || '—'}
          </Typography>
        </Stack>
        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" sx={{ mt: 0.5 }}>
          {place && (
            <Typography variant="caption" color="text.secondary">
              {place}
            </Typography>
          )}
          <Chip
            size="small"
            variant="outlined"
            label={`${fa(order.itemCount)} قلم`}
            sx={{ height: 20, fontSize: 11 }}
          />
          {order.transportName && (
            <Chip
              size="small"
              variant="outlined"
              icon={<LocalShippingRounded sx={{ fontSize: 13 }} />}
              label={order.transportName}
              sx={{ height: 20, fontSize: 11 }}
            />
          )}
          {order.payOnDelivery && (
            <Chip
              size="small"
              color="warning"
              icon={<PaymentsRounded sx={{ fontSize: 13 }} />}
              label="پرداخت در محل"
              sx={{ height: 20, fontSize: 11 }}
            />
          )}
          {!order.recipient.address && (
            <Chip size="small" color="error" label="بدون نشانی" sx={{ height: 20, fontSize: 11 }} />
          )}
        </Stack>
      </Box>
      <Tooltip title={queued ? 'یک نسخهٔ دیگر به صف اضافه کن' : 'افزودن به صف چاپ'}>
        <IconButton size="small" color={queued ? 'primary' : 'default'} onClick={onAdd}>
          {queued ? <DoneAllRounded fontSize="small" /> : <AddRounded fontSize="small" />}
        </IconButton>
      </Tooltip>
    </Stack>
  );
}

export default function OrderSearchPanel(props: Props) {
  const { results, queuedIds, addToQueue, addAll } = props;

  return (
    <Paper
      elevation={0}
      sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2, border: 1, borderColor: 'divider' }}
    >
      <Stack spacing={1.5}>
        <TextField
          size="small"
          fullWidth
          value={props.query}
          onChange={(event) => props.setQuery(event.target.value)}
          placeholder="شمارهٔ سفارش، نام گیرنده، تلفن، شهر یا کد رهگیری…"
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRounded fontSize="small" />
              </InputAdornment>
            ),
          }}
        />

        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={props.pendingOnly}
                onChange={(event) => props.setPendingOnly(event.target.checked)}
              />
            }
            label={<Typography variant="body2">فقط ارسال‌نشده‌ها</Typography>}
          />
          <Box sx={{ flex: 1 }} />
          <Button
            size="small"
            startIcon={<PlaylistAddRounded />}
            disabled={!results.length}
            onClick={() => addAll(results)}
          >
            افزودن همه
          </Button>
          <Tooltip title="بارگذاری دوباره">
            <span>
              <IconButton size="small" onClick={props.refresh} disabled={props.isValidating}>
                <RefreshRounded fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        {(props.isLoading || props.isValidating) && <LinearProgress />}
        {Boolean(props.error) && (
          <Alert severity="error">
            {(props.error as Error)?.message ?? 'خطا در دریافت سفارش‌ها.'}
          </Alert>
        )}

        <Typography variant="caption" color="text.secondary">
          {fa(results.length)} از {fa(props.total)} سفارش
        </Typography>

        <Stack spacing={1} sx={{ maxHeight: 460, overflowY: 'auto', pl: 0.5 }}>
          {results.map((order) => (
            <OrderRow
              key={order.orderId}
              order={order}
              queued={queuedIds.has(order.orderId)}
              onAdd={() => addToQueue(order)}
            />
          ))}
          {!props.isLoading && results.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
              سفارشی با این مشخصات پیدا نشد.
            </Typography>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
}
