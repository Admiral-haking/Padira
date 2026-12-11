'use client';

import JalaliDateField from '@/components/jalali-date-field';
import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  LinearProgress,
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
import WarehouseRoundedIcon from '@mui/icons-material/WarehouseRounded';
import { toman } from './insight-helpers';

import type { useWarehousesController } from './warehouses.warehouses-controller';

type Model = ReturnType<typeof useWarehousesController>;

const DELIVERY_TYPES = [
  { value: 'mobile_hub', label: 'هاب سیار' },
  { value: 'seller', label: 'ارسال توسط فروشنده' },
  { value: 'post', label: 'پست' },
  { value: 'compensation', label: 'جبرانی' },
  { value: 'retail_consignment', label: 'امانی خرده‌فروشی' },
] as const;

/** `GET /packages/warehouses` and the capacity check the create flows need. */
export function renderWarehouses(model: Model) {
  const isInitialLoading = model.loading && !model.warehouses.length;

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
            انبارهای دیجی‌کالا و ظرفیت ارسال
          </Typography>
          <Typography variant="caption" color="text.secondary">
            پیش از ساخت مرسوله، ظرفیت باقی‌ماندهٔ انبار مقصد را بررسی کنید.
          </Typography>
        </Stack>
        <RefreshButton disabled={model.loading} onClick={model.loadWarehouses} />
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} gap={1} flexWrap="wrap" sx={{ mb: 1.5 }}>
        <TextField
          size="small"
          select
          label="نوع تحویل"
          value={model.deliveryType}
          onChange={(e) => model.setDeliveryType(e.target.value as never)}
          sx={{ minWidth: 180 }}
        >
          {DELIVERY_TYPES.map((type) => (
            <MenuItem key={type.value} value={type.value}>
              {type.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          select
          label="نوع مرسوله"
          value={model.packageType}
          onChange={(e) => model.setPackageType(e.target.value as never)}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="consignment">امانی (consignment)</MenuItem>
          <MenuItem value="order_fulfilment">تأمین سفارش</MenuItem>
        </TextField>
        <JalaliDateField
          size="small"
          label="تاریخ تحویل"
          withTime
          value={model.date}
          onChange={model.setDate}
          className="min-w-[170px]"
        />
        <TextField
          size="small"
          label="شناسه واریانت‌ها"
          value={model.variantsInput}
          onChange={(e) => model.setVariantsInput(e.target.value)}
          placeholder="مثلاً 12345,67890"
          helperText="با ویرگول جدا کنید"
          sx={{ minWidth: 200 }}
        />
        <TextField
          size="small"
          label="تعداد هر واریانت"
          value={model.countsInput}
          onChange={(e) => model.setCountsInput(e.target.value)}
          placeholder="مثلاً 2,1"
          helperText="خالی = ۱ برای همه"
          sx={{ minWidth: 160 }}
        />
      </Stack>

      {model.error && (
        <Typography variant="body2" color="error.main" sx={{ mb: 2 }}>
          {model.error}
        </Typography>
      )}

      {isInitialLoading && (
        <Stack spacing={1} sx={{ mb: 2 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} height={48} sx={{ borderRadius: 1 }} />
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
        <Table size="small" sx={{ minWidth: 760 }}>
          <TableHead>
            <TableRow>
              <TableCell>انبار</TableCell>
              <TableCell>نشانی</TableCell>
              <TableCell>کد پستی</TableCell>
              <TableCell align="center">ظرفیت</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {model.warehouses.map((warehouse) => (
              <TableRow key={String(warehouse.id)} hover>
                <TableCell>
                  <Stack direction="row" gap={0.75} alignItems="center">
                    <WarehouseRoundedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                    <Typography variant="body2" fontWeight={600}>
                      {warehouse.title ?? `انبار ${warehouse.id}`}
                    </Typography>
                  </Stack>
                </TableCell>
                <TableCell>
                  <Typography variant="caption">{warehouse.address ?? '—'}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="caption" fontFamily="monospace">
                    {warehouse.postal_code ?? '—'}
                  </Typography>
                </TableCell>
                <TableCell align="center">
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={model.capacitiesLoading || !warehouse.id}
                    onClick={() => warehouse.id && model.loadCapacities(warehouse.id)}
                  >
                    {model.capacitiesLoading && model.selectedWarehouseId === warehouse.id
                      ? 'در حال بررسی…'
                      : 'بررسی ظرفیت'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!isInitialLoading && !model.warehouses.length && (
              <TableRow>
                <TableCell colSpan={4} align="center">
                  <Typography variant="subtitle2" sx={{ py: 4 }}>
                    انباری برای این نوع تحویل یافت نشد
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {model.capacitiesError && (
        <Typography variant="body2" color="error.main" sx={{ mt: 2 }}>
          {model.capacitiesError}
        </Typography>
      )}

      {model.capacitiesLoading && (
        <Stack direction="row" gap={1} alignItems="center" sx={{ mt: 2 }}>
          <CircularProgress size={16} />
          <Typography variant="caption" color="text.secondary">
            در حال دریافت ظرفیت…
          </Typography>
        </Stack>
      )}

      {!model.capacitiesLoading && model.selectedWarehouseId && !model.capacitiesError && (
        <Box sx={{ mt: 2 }}>
          <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
            <Typography variant="subtitle2" fontWeight={700}>
              ظرفیت‌های انبار {model.selectedWarehouseId.toLocaleString('fa-IR')}
            </Typography>
            {model.price && (
              <Chip
                size="small"
                variant="outlined"
                label={`هزینه ارسال: ${toman(Number(model.price))} ت`}
              />
            )}
          </Stack>
          <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 1 }}>
            {model.capacities.length === 0 && (
              <Typography variant="caption" color="text.secondary">
                ظرفیت آزادی برای این تاریخ و این واریانت‌ها وجود ندارد.
              </Typography>
            )}
            {model.capacities.map((capacity) => (
              <Chip
                key={String(capacity.capacity_id)}
                size="small"
                color={capacity.disabled ? 'error' : 'success'}
                variant="outlined"
                label={`${
                  capacity.starts_at != null && capacity.ends_at != null
                    ? `${capacity.starts_at}–${capacity.ends_at}`
                    : String(capacity.date ?? '').slice(0, 16)
                } · باقی‌مانده ${Number(capacity.remained_size_chunk ?? 0).toLocaleString('fa-IR')}${
                  capacity.disabled ? ' · غیرفعال' : ''
                }`}
              />
            ))}
          </Stack>
        </Box>
      )}
    </Box>
  );
}
