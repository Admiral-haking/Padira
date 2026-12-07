'use client';

import { PageJumper } from '@/components/search/pagination';
import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  InputAdornment,
  LinearProgress,
  MenuItem,
  Pagination,
  Skeleton,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { KpiCard } from './insight-components';
import { toman, n } from './insight-helpers';
import {
  SBS_NEXT_STATUS_LABELS,
  SBS_PROVIDER_LABELS,
  SBS_STATUS_LABELS,
  type SbsStatus,
} from './sbs-orders-types';
import SbsShipmentDialog from './sbs-orders.shipment-dialog';

import type { useSbsOrdersController } from './sbs-orders.sbs-orders-controller';

type Model = ReturnType<typeof useSbsOrdersController>;

/** `GET /ship-by-seller-orders` — orders the seller ships itself. */
export function renderSbsOrders(model: Model) {
  const isInitialLoading = model.loading && !model.items.length;
  const todayCount = Object.values(model.stats?.shipments_per_day ?? {}).slice(-1)[0] ?? 0;

  return (
    <Box>
      {model.loading && <LinearProgress sx={{ mb: 1 }} />}

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        gap={1}
        sx={{ mb: 1.5 }}
      >
        <Stack>
          <Typography variant="h6" fontWeight={800}>
            مرسولات ارسال توسط فروشنده (SBS)
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {model.totalRows.toLocaleString('fa-IR')} مرسوله — صفحه{' '}
            {model.page.toLocaleString('fa-IR')} از {model.totalPages.toLocaleString('fa-IR')}
          </Typography>
        </Stack>
        <RefreshButton disabled={model.loading} onClick={model.load} />
      </Stack>

      {model.stats && (
        <Stack direction="row" gap={1.5} flexWrap="wrap" sx={{ mb: 2 }}>
          <KpiCard
            title="مرسولات آخرین روز ثبت‌شده"
            value={n(Number(todayCount))}
            color="primary.main"
            icon={<span>📦</span>}
          />
          <KpiCard
            title="فاصله تا آخرین مرسوله (روز)"
            value={n(Number(model.stats.latest_shipment_diff ?? 0))}
            color="info.main"
            icon={<span>🗓️</span>}
          />
          <KpiCard
            title="انتخاب‌شده برای عملیات گروهی"
            value={n(model.selected.size)}
            color="warning.main"
            icon={<span>☑️</span>}
          />
        </Stack>
      )}

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        gap={1}
        flexWrap="wrap"
        alignItems="center"
        sx={{ mb: 1.5 }}
      >
        <TextField
          size="small"
          label="جست‌وجو"
          value={model.filters.search}
          onChange={(e) => model.updateFilter('search', e.target.value)}
          placeholder="سفارش، مرسوله، شناسه یا بارکد"
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
          sx={{ flex: 1, minWidth: 220 }}
        />
        <TextField
          size="small"
          select
          label="وضعیت"
          value={model.filters.status}
          onChange={(e) => model.updateFilter('status', e.target.value as SbsStatus)}
          sx={{ minWidth: 150 }}
        >
          <MenuItem value="">همه</MenuItem>
          {Object.entries(SBS_STATUS_LABELS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          select
          label="روش ارسال"
          value={model.filters.provider}
          onChange={(e) => model.updateFilter('provider', e.target.value as never)}
          sx={{ minWidth: 170 }}
        >
          <MenuItem value="">همه</MenuItem>
          {Object.entries(SBS_PROVIDER_LABELS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={model.filters.criticalOnly}
              onChange={(e) => model.updateFilter('criticalOnly', e.target.checked)}
            />
          }
          label={<Typography variant="caption">فقط بحرانی</Typography>}
        />
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={model.filters.includePast}
              onChange={(e) => model.updateFilter('includePast', e.target.checked)}
            />
          }
          label={<Typography variant="caption">شامل گذشته</Typography>}
        />
      </Stack>

      {model.selected.size > 0 && (
        <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap" sx={{ mb: 1.5 }}>
          <Typography variant="body2" fontWeight={700}>
            {model.selected.size.toLocaleString('fa-IR')} مرسوله انتخاب شده
          </Typography>
          {Object.entries(SBS_NEXT_STATUS_LABELS).map(([value, label]) => (
            <Button
              key={value}
              size="small"
              variant="outlined"
              disabled={model.busy}
              onClick={() => model.batchUpdateStatus(value)}
            >
              {label}
            </Button>
          ))}
          <Button size="small" color="inherit" onClick={() => model.setSelected(new Set())}>
            لغو انتخاب
          </Button>
        </Stack>
      )}

      {model.error && (
        <Typography variant="body2" color="error.main" sx={{ mb: 2 }}>
          {model.error}
        </Typography>
      )}

      {isInitialLoading && (
        <Stack spacing={1} sx={{ mb: 2 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} height={52} sx={{ borderRadius: 1 }} />
          ))}
        </Stack>
      )}

      <TableContainer
        sx={{
          display: isInitialLoading ? 'none' : 'block',
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          overflowX: 'auto',
        }}
      >
        <Table size="small" sx={{ minWidth: 980 }}>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox" />
              <TableCell>مرسوله</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell>مهلت تحویل</TableCell>
              <TableCell>مقصد</TableCell>
              <TableCell>اقلام</TableCell>
              <TableCell>کد رهگیری</TableCell>
              <TableCell align="center">جزئیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {model.items.map((item, index) => {
              const shipmentId = Number(item.shipmentId ?? 0);
              return (
                <TableRow key={`${shipmentId}-${index}`} hover>
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={model.selected.has(shipmentId)}
                      onChange={(e) => model.toggleSelected(shipmentId, e.target.checked)}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontFamily="monospace">
                      {shipmentId || '—'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      سفارش {item.orderId ?? '—'} · {item.orderDate ?? ''}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" gap={0.5} flexWrap="wrap">
                      <Chip size="small" variant="outlined" label={item.status?.text_fa ?? '—'} />
                      {item.isDelayed && <Chip size="small" color="error" label="تأخیری" />}
                      {item.edited && <Chip size="small" variant="outlined" label="ویرایش‌شده" />}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption">
                      {item.promiseDate ?? item.postPromiseDate ?? '—'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption">
                      {[item.address?.state, item.address?.city].filter(Boolean).join(' / ') || '—'}
                    </Typography>
                  </TableCell>
                  <TableCell>{n(item.itemCount ?? 0)}</TableCell>
                  <TableCell>
                    <Typography variant="caption" fontFamily="monospace">
                      {item.trackingCode || '—'}
                    </Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Button
                      size="small"
                      onClick={() => model.openShipment(shipmentId)}
                      disabled={!shipmentId}
                    >
                      مشاهده و عملیات
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
            {!isInitialLoading && !model.items.length && (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Typography variant="subtitle2" sx={{ py: 4 }}>
                    مرسوله‌ای با این فیلترها یافت نشد
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems="center"
        justifyContent="space-between"
        gap={1.5}
        sx={{ mt: 2 }}
      >
        <Typography variant="caption" color="text.secondary">
          مجموع هزینهٔ ارسال صفحه:{' '}
          {toman(model.items.reduce((s, i) => s + (i.shippingCost ?? 0), 0))} ت
        </Typography>
        <Pagination
          page={model.page}
          count={model.totalPages}
          siblingCount={1}
          boundaryCount={1}
          onChange={(_, value) => model.setPage(value)}
        />
        <PageJumper pages={model.totalPages} onJump={(value) => model.setPage(value)} />
      </Stack>

      <SbsShipmentDialog model={model} />
    </Box>
  );
}
