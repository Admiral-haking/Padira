'use client';

import { CheckCircleRounded, WarningAmberRounded } from '@mui/icons-material';
import { Box, Button, Checkbox, Chip, Stack, TableCell, TableRow, Typography } from '@mui/material';
import Link from 'next/link';
import type { InventoryComparisonItem } from '../inventory-comparison-types';
import { serviceLabels } from '../inventory-comparison-helpers';
import { buildComparisonRowState } from '../inventory-comparison-row-state';
import { ServiceCell, SiteStockCell } from '../index';
import {
  InventoryHistory,
  MarketplaceStockSummary,
} from '@/components/admin/inventory/inventory-primitives';

type Props = {
  item: InventoryComparisonItem;
  selected: boolean;
  syncing: boolean;
  onToggleSelection: (id: string) => void;
  onSync: (id: string) => void;
  onOpenDetails: (item: InventoryComparisonItem) => void;
};

export default function InventoryComparisonTableRow({
  item,
  selected,
  syncing,
  onToggleSelection,
  onSync,
  onOpenDetails,
}: Props) {
  const { statusItems, availabilityIssue, reservationOnly, hasServices } =
    buildComparisonRowState(item);

  return (
    <TableRow
      selected={selected}
      sx={{
        bgcolor: availabilityIssue
          ? 'rgba(var(--mui-palette-error-mainChannel) / 0.065)'
          : reservationOnly
            ? 'rgba(var(--mui-palette-info-mainChannel) / 0.055)'
            : undefined,
        '&:hover': {
          bgcolor: availabilityIssue
            ? 'rgba(var(--mui-palette-error-mainChannel) / 0.1)'
            : reservationOnly
              ? 'rgba(var(--mui-palette-info-mainChannel) / 0.095)'
              : undefined,
        },
      }}
    >
      <TableCell>
        <Checkbox
          disabled={!hasServices || availabilityIssue}
          checked={selected}
          onChange={() => onToggleSelection(item.variantId)}
        />
      </TableCell>
      <TableCell sx={{ width: 320 }}>
        <Stack direction="row" spacing={1.25} alignItems="flex-start">
          <Box
            component="img"
            src={
              item.imageId && item.imageId !== 'null'
                ? `/api/media/${item.imageId}`
                : '/placeholder.jpg'
            }
            width={48}
            height={48}
            alt={item.title}
            sx={{
              flex: '0 0 auto',
              borderRadius: 1,
              objectFit: 'cover',
              bgcolor: 'background.default',
            }}
          />
          <Stack spacing={0.25} sx={{ minWidth: 0, maxWidth: 238 }}>
            <Typography
              component={Link}
              href={`/product/${item.slug}`}
              target="_blank"
              variant="body2"
              color="text.primary"
              fontWeight={800}
              title={item.title}
              sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere', textDecoration: 'none' }}
            >
              {item.title}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              dir="ltr"
              sx={{ display: 'block', overflowWrap: 'anywhere' }}
            >
              بارکد: {item.barcode || 'N/A'} | SKU: {item.sku || 'N/A'}
            </Typography>
            {item.missingServices?.length ? (
              <Typography
                variant="caption"
                color="warning.main"
                sx={{ display: 'block', overflowWrap: 'anywhere' }}
              >
                بدون اتصال:{' '}
                {item.missingServices.map((name) => serviceLabels[name]?.label ?? name).join('، ')}
              </Typography>
            ) : null}
          </Stack>
        </Stack>
      </TableCell>
      <TableCell sx={{ width: 315 }}>
        <SiteStockCell item={item} />
      </TableCell>
      <TableCell sx={{ width: 270 }}>
        <ServiceCell item={item} service="digikala" />
      </TableCell>
      <TableCell sx={{ width: 270 }}>
        <ServiceCell item={item} service="snapp" />
      </TableCell>
      <TableCell sx={{ width: 270 }}>
        <ServiceCell item={item} service="basalaam" />
      </TableCell>
      <TableCell sx={{ width: 180 }}>
        <Stack spacing={0.65} alignItems="flex-start">
          {statusItems.map((statusItem) => (
            <Chip
              key={statusItem.key}
              size="small"
              color={statusItem.color}
              variant={statusItem.warning ? 'filled' : 'outlined'}
              icon={
                statusItem.warning ? (
                  <WarningAmberRounded />
                ) : statusItem.key === 'synced' ? (
                  <CheckCircleRounded />
                ) : undefined
              }
              label={statusItem.label}
              title={statusItem.title}
            />
          ))}
          <MarketplaceStockSummary services={item.services} />
          <InventoryHistory
            version={item.inventoryVersion}
            changedAt={item.lastStockChangeAt}
            reason={item.lastStockChangeReason}
          />
        </Stack>
      </TableCell>
      <TableCell align="right" sx={{ width: 145 }}>
        <Stack spacing={0.75} alignItems="flex-end">
          <Button
            size="small"
            variant={item.hasMismatch ? 'contained' : 'outlined'}
            disabled={syncing || !hasServices || availabilityIssue}
            title={availabilityIssue ? 'ابتدا خطای موجودی سایت را اصلاح کنید.' : undefined}
            onClick={() => onSync(item.variantId)}
          >
            {syncing ? 'در حال همگام‌سازی…' : 'همگام‌سازی'}
          </Button>
          {availabilityIssue ? (
            <Button
              size="small"
              color="error"
              component={Link}
              href={`/admin/catalog/variants?q=${encodeURIComponent(item.barcode || item.sku || item.variantId)}`}
            >
              اصلاح موجودی
            </Button>
          ) : null}
          <Button size="small" variant="text" onClick={() => onOpenDetails(item)}>
            جزئیات
          </Button>
          <Button
            size="small"
            variant="text"
            component={Link}
            target="_blank"
            href={`/admin/inventory-events/${item.variantId}`}
          >
            تاریخچه
          </Button>
        </Stack>
      </TableCell>
    </TableRow>
  );
}
