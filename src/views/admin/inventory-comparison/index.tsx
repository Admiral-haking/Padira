'use client';
import { useInventoryComparisonViewController } from './index.inventory-comparison-view-controller';
import { renderInventoryComparisonView } from './index.inventory-comparison-view-view';

import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  FormControl,
  Grid,
  InputAdornment,
  InputLabel,
  LinearProgress,
  MenuItem,
  Pagination,
  Paper,
  Select,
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
import { RefreshRounded, SearchRounded, SyncRounded } from '@mui/icons-material';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { PageJumper } from '@/components/search/pagination';
import useRequestCache from '@/hooks/use-request-cache';
import { toast } from 'sonner';

import type {
  ServiceName,
  InventoryComparisonItem,
  PaletteColorKey,
} from './inventory-comparison-types';
import { numberFormatter, serviceLabels, fetcher, buildUrl } from './inventory-comparison-helpers';
import { getSiteInventoryState } from '@/lib/inventory-comparison-state';
import { computeVisibleInventory } from '@/lib/inventory-state';
import {
  buildServiceStockView,
  mismatchIntensity,
  relativeTime,
  type ServiceStockRow,
  type ServiceChipColor,
} from './inventory-comparison-row-view';

export { InventoryComparisonStatCard as StatCard } from './components/InventoryComparisonStatCard';

function ServiceStockCard({
  row,
  service,
  meta,
  siteStock,
  marketplaceStock,
}: {
  row: ServiceStockRow;
  service: ServiceName;
  meta: (typeof serviceLabels)[ServiceName];
  siteStock: number;
  marketplaceStock: number;
}) {
  const view = buildServiceStockView({ row, service, siteStock, marketplaceStock });
  const mismatchAlpha = mismatchIntensity(
    view.stockState.difference,
    view.stockState.nearestExpectedQuantity,
  );

  return (
    <Paper
      elevation={0}
      sx={{
        p: 1,
        borderRadius: 2,
        border: '1px solid',
        borderColor: view.stockState.mismatch
          ? `rgba(var(--mui-palette-error-mainChannel) / ${mismatchAlpha + 0.16})`
          : 'rgba(var(--mui-palette-success-mainChannel) / 0.42)',
        bgcolor: view.stockState.mismatch
          ? `rgba(var(--mui-palette-error-mainChannel) / ${mismatchAlpha})`
          : 'rgba(var(--mui-palette-success-mainChannel) / 0.055)',
      }}
    >
      <Stack spacing={0.75}>
        <Stack direction="row" justifyContent="space-between" gap={1} alignItems="center">
          <Box sx={{ minWidth: 0 }}>
            <Typography
              variant="caption"
              fontWeight={800}
              noWrap
              title={row.displayName || row.vendorId}
              sx={{ display: 'block', maxWidth: 142 }}
            >
              {row.displayName || row.vendorId}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              dir="ltr"
              title={row.vendorId}
              sx={{
                display: 'block',
                maxWidth: 142,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {row.vendorId}
            </Typography>
          </Box>
          <Chip
            size="small"
            color={view.color}
            variant={view.stockState.mismatch ? 'filled' : 'outlined'}
            sx={{ flex: '0 0 auto' }}
            label={
              view.stockState.mismatch
                ? 'اختلاف'
                : view.reservationBalanced
                  ? 'رزرو فعال'
                  : 'هماهنگ'
            }
          />
        </Stack>

        <Stack direction="row" justifyContent="space-between" alignItems="baseline">
          <Typography variant="caption" color="text.secondary">
            موجودی سرویس
          </Typography>
          <Typography variant="subtitle2" fontWeight={950}>
            {numberFormatter.format(view.stockState.effectiveQuantity)}
          </Typography>
        </Stack>
        {service === 'digikala' && (view.warehouseStock > 0 || view.onTheWayStock > 0) ? (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            فروشنده {numberFormatter.format(view.stockState.quantity)}
            {view.warehouseStock > 0
              ? ` • نزد دیجی‌کالا ${numberFormatter.format(view.warehouseStock)}`
              : ''}
            {view.onTheWayStock > 0
              ? ` • در راه ${numberFormatter.format(view.onTheWayStock)}`
              : ''}
          </Typography>
        ) : null}

        {view.hasReservation ? (
          <Box
            sx={{
              p: 0.75,
              borderRadius: 1.5,
              color: 'info.dark',
              bgcolor: 'rgba(var(--mui-palette-info-mainChannel) / 0.09)',
            }}
          >
            <Typography variant="caption" fontWeight={800} sx={{ display: 'block' }}>
              رزرو این شعبه: {numberFormatter.format(view.reservation)}
            </Typography>
            <Typography variant="caption" sx={{ display: 'block', lineHeight: 1.7 }}>
              مقادیر قابل قبول: {numberFormatter.format(view.stockState.effectiveAvailableQuantity)}{' '}
              یا {numberFormatter.format(view.stockState.listedQuantity)}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', overflowWrap: 'anywhere' }}
            >
              رزرو انبار دیجی‌کالا {numberFormatter.format(view.siteReservation)} • فروشنده{' '}
              {numberFormatter.format(view.sellerReservation)}
              {view.activeOrderReservation > view.ledgerReservation
                ? ` • سفارش فعال ${numberFormatter.format(view.activeOrderReservation)}`
                : ''}
            </Typography>
          </Box>
        ) : (
          <Typography variant="caption" color="text.secondary">
            مقدار مورد انتظار: {numberFormatter.format(view.stockState.availableQuantity)}
          </Typography>
        )}

        {siteStock !== marketplaceStock ? (
          <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            موجودی قابل‌فروش سایت {numberFormatter.format(siteStock)} است؛ هدف سرویس به‌صورت
            محافظه‌کارانه {numberFormatter.format(marketplaceStock)} واحد کامل محاسبه شده است.
          </Typography>
        ) : null}

        {view.stockState.mismatch ? (
          <Typography
            variant="caption"
            sx={{
              color: 'error.dark',
              bgcolor: `rgba(var(--mui-palette-error-mainChannel) / ${mismatchAlpha + 0.03})`,
              borderRadius: 1.25,
              px: 0.75,
              py: 0.45,
              lineHeight: 1.7,
              overflowWrap: 'anywhere',
            }}
          >
            {view.stockState.difference > 0 ? 'مازاد' : 'کسری'}{' '}
            {numberFormatter.format(Math.abs(view.stockState.difference))} نسبت به نزدیک‌ترین مقدار
            قابل قبول ({numberFormatter.format(view.stockState.nearestExpectedQuantity)})
          </Typography>
        ) : null}

        {view.validUpdatedAt ? (
          <Typography
            variant="caption"
            color="text.disabled"
            title={view.updatedAt?.toLocaleString('fa-IR')}
          >
            آخرین دریافت: {view.updatedAt ? relativeTime(view.updatedAt) : ''}
          </Typography>
        ) : null}
      </Stack>
    </Paper>
  );
}

export function ServiceCell({
  item,
  service,
}: {
  item: InventoryComparisonItem;
  service: ServiceName;
}) {
  const rows = item.services[service] ?? [];
  const meta = serviceLabels[service];
  const siteStock = Number(item.siteStock ?? 0);
  const marketplaceStock = Number(item.marketplaceStock ?? Math.floor(siteStock));
  const rowAvailableStocks = new Map<string, number>();
  const dgkReservations = Object.fromEntries(
    rows.map((row) => [
      row.id,
      Math.max(0, Number(row.sellerReservation ?? 0) || 0) +
        Math.max(0, Number(row.digikalaReservation ?? 0) || 0),
    ]),
  );
  const dgkPriorityOrder = rows.map((row) => row.id);
  for (const row of rows) {
    rowAvailableStocks.set(
      row.id,
      service === 'digikala'
        ? computeVisibleInventory({
            totalQuantity: marketplaceStock,
            accountId: row.id,
            reservations: dgkReservations,
            priorityOrder: dgkPriorityOrder,
          })
        : marketplaceStock,
    );
  }

  if (!rows.length) {
    return (
      <Chip
        size="small"
        variant="outlined"
        label="وصل نیست"
        sx={{ color: 'text.secondary', borderStyle: 'dashed' }}
      />
    );
  }

  return (
    <Stack spacing={0.75} sx={{ width: 240, maxWidth: 240 }}>
      {rows.map((row) => (
        <ServiceStockCard
          key={row.id}
          row={row}
          service={service}
          meta={meta}
          siteStock={siteStock}
          marketplaceStock={rowAvailableStocks.get(row.id) ?? marketplaceStock}
        />
      ))}
    </Stack>
  );
}

export function SiteStockCell({ item }: { item: InventoryComparisonItem }) {
  const state = getSiteInventoryState({
    baseQuantity: item.siteBaseQuantity ?? item.siteStock,
    availableQuantity: item.siteAvailable ?? item.siteStock,
    reservations: item.siteReservations,
  });
  const issue = state.hasIssue;
  const reservations = state.reservations;
  const reservedParts = [
    reservations.site > 0 ? `سایت ${numberFormatter.format(reservations.site)}` : null,
    reservations.digikala > 0 ? `دیجی‌کالا ${numberFormatter.format(reservations.digikala)}` : null,
    reservations.basalaam > 0 ? `باسلام ${numberFormatter.format(reservations.basalaam)}` : null,
  ].filter(Boolean) as string[];

  return (
    <Stack spacing={0.75} sx={{ minWidth: 285 }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(78px, 1fr))',
          gap: 0.65,
        }}
      >
        {[
          { label: 'موجودی اصلی', value: state.baseQuantity, color: 'text.primary' },
          { label: 'رزروشده', value: state.reservedQuantity, color: 'info.main' },
          {
            label: 'باقی‌مانده',
            value: state.expectedAvailableQuantity,
            color: issue ? 'error.main' : 'success.main',
          },
        ].map((metric) => (
          <Box
            key={metric.label}
            sx={{
              px: 0.75,
              py: 0.65,
              borderRadius: 1.5,
              border: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
              textAlign: 'center',
            }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              {metric.label}
            </Typography>
            <Typography variant="subtitle2" fontWeight={950} color={metric.color}>
              {numberFormatter.format(metric.value)}
            </Typography>
          </Box>
        ))}
      </Box>
      <Typography variant="caption" color="text.secondary" textAlign="center">
        {numberFormatter.format(state.baseQuantity)} −{' '}
        {numberFormatter.format(state.reservedQuantity)} ={' '}
        {numberFormatter.format(state.expectedAvailableQuantity)} قابل فروش
      </Typography>
      {reservedParts.length ? (
        <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap>
          {reservedParts.map((part) => (
            <Chip key={part} size="small" variant="outlined" color="info" label={part} />
          ))}
        </Stack>
      ) : null}
      {state.overReservedBy > 0 ? (
        <Typography
          variant="caption"
          sx={{
            px: 1,
            py: 0.4,
            borderRadius: 1.5,
            color: 'error.dark',
            bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.1)',
            border: '1px solid rgba(var(--mui-palette-error-mainChannel) / 0.25)',
            lineHeight: 1.7,
          }}
        >
          خطای رزرو: مجموع رزروها {numberFormatter.format(state.overReservedBy)} عدد بیشتر از موجودی
          اصلی است.
        </Typography>
      ) : null}
      {state.hasQuantityMismatch ? (
        <Typography
          variant="caption"
          sx={{
            px: 1,
            py: 0.5,
            borderRadius: 1.5,
            color: 'error.dark',
            bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.1)',
            border: '1px solid rgba(var(--mui-palette-error-mainChannel) / 0.25)',
            lineHeight: 1.7,
          }}
        >
          خطای محاسبه: مقدار قابل‌فروش ثبت‌شده {numberFormatter.format(state.availableQuantity)}{' '}
          است؛ مقدار صحیح طبق فرمول {numberFormatter.format(state.expectedAvailableQuantity)} است.
        </Typography>
      ) : null}
      {state.isFullyReserved && !issue ? (
        <Typography
          variant="caption"
          sx={{
            px: 1,
            py: 0.45,
            borderRadius: 1.5,
            color: 'info.dark',
            bgcolor: 'rgba(var(--mui-palette-info-mainChannel) / 0.09)',
            lineHeight: 1.7,
          }}
        >
          تمام موجودی اصلی رزرو شده و باقی‌مانده قابل فروش صفر است؛ این وضعیت خطا نیست.
        </Typography>
      ) : null}
    </Stack>
  );
}

export default function InventoryComparisonView() {
  const model = useInventoryComparisonViewController();
  return renderInventoryComparisonView(model);
}
