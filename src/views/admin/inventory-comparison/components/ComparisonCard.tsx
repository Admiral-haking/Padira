'use client';

import { Box, Button, Checkbox, Chip, Paper, Stack, Typography } from '@mui/material';

import { numberFormatter, serviceLabels } from '../inventory-comparison-helpers';
import { buildComparisonRowState } from '../inventory-comparison-row-state';
import type { InventoryComparisonItem, ServiceName } from '../inventory-comparison-types';

const SERVICES: ServiceName[] = ['digikala', 'snapp', 'basalaam'];

function Metric({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <Box sx={{ flex: 1, textAlign: 'center', px: 0.5 }}>
      <Typography variant="caption" color="text.secondary" display="block">
        {label}
      </Typography>
      <Typography variant="subtitle2" fontWeight={950} color={color}>
        {numberFormatter.format(value)}
      </Typography>
    </Box>
  );
}

/**
 * Phone rendering of a comparison row. The desktop table is 1520px wide by
 * design (three marketplace columns side by side); on a phone that is a
 * horizontal-scroll maze, so the same row becomes a card with the site numbers
 * on one line and one chip per linked service.
 */
export default function ComparisonCard({
  item,
  selected,
  syncing,
  onToggleSelect,
  onOpenDetails,
  onSync,
}: {
  item: InventoryComparisonItem;
  selected: boolean;
  syncing: boolean;
  onToggleSelect: (variantId: string) => void;
  onOpenDetails: (item: InventoryComparisonItem) => void;
  onSync: (variantId: string) => void;
}) {
  const state = buildComparisonRowState(item);
  const hasVisibleMismatch = state.availabilityIssue || item.hasMismatch;

  return (
    <Paper
      elevation={0}
      sx={{
        p: 1.5,
        borderRadius: 2,
        border: 1,
        borderColor: hasVisibleMismatch ? 'error.light' : 'divider',
        bgcolor: hasVisibleMismatch
          ? 'rgba(var(--mui-palette-error-mainChannel) / 0.05)'
          : undefined,
      }}
    >
      <Stack spacing={1.1}>
        <Stack direction="row" spacing={1} alignItems="flex-start">
          <Checkbox
            size="small"
            disabled={state.syncBlocked}
            checked={selected}
            onChange={() => onToggleSelect(item.variantId)}
            sx={{ mt: -0.5, ml: -0.5 }}
            inputProps={{ 'aria-label': `انتخاب ${item.title}` }}
          />
          <Box
            component="img"
            src={
              item.imageId && item.imageId !== 'null'
                ? `/api/media/${item.imageId}`
                : '/placeholder.jpg'
            }
            width={44}
            height={44}
            alt=""
            sx={{ borderRadius: 1, objectFit: 'cover', flex: '0 0 auto' }}
          />
          <Box minWidth={0} flex={1}>
            <Typography variant="body2" fontWeight={850} sx={{ overflowWrap: 'anywhere' }}>
              {item.title}
            </Typography>
            <Typography variant="caption" color="text.secondary" dir="ltr" display="block">
              {item.barcode || 'N/A'} | {item.sku || 'N/A'}
            </Typography>
          </Box>
        </Stack>

        <Stack
          direction="row"
          sx={{ borderRadius: 1.5, border: 1, borderColor: 'divider', py: 0.6 }}
        >
          <Metric label="اصلی" value={item.siteBaseQuantity ?? 0} color="text.primary" />
          <Metric label="رزرو" value={item.siteReservedTotal ?? 0} color="info.main" />
          <Metric
            label="باقی‌مانده"
            value={item.siteExpectedAvailable ?? 0}
            color={hasVisibleMismatch ? 'error.main' : 'success.main'}
          />
        </Stack>

        <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap>
          {SERVICES.map((service) => {
            const rows = item.services[service] ?? [];
            if (!rows.length) return null;
            const quantity = rows.reduce((sum, row) => sum + Number(row.quantity ?? 0), 0);
            return (
              <Chip
                key={service}
                size="small"
                variant="outlined"
                label={`${serviceLabels[service].label}: ${numberFormatter.format(quantity)}`}
              />
            );
          })}
          {item.missingServices?.length ? (
            <Chip
              size="small"
              variant="outlined"
              color="warning"
              label={`بدون اتصال: ${item.missingServices
                .map((name) => serviceLabels[name]?.label ?? name)
                .join('، ')}`}
            />
          ) : null}
        </Stack>

        <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap>
          {state.statusItems.map((status) => (
            <Chip
              key={status.key}
              size="small"
              color={status.color}
              variant={status.warning ? 'filled' : 'outlined'}
              label={status.label}
            />
          ))}
        </Stack>

        <Stack direction="row" gap={1}>
          <Button
            size="small"
            variant="outlined"
            sx={{ flex: 1 }}
            onClick={() => onOpenDetails(item)}
          >
            جزئیات
          </Button>
          <Button
            size="small"
            variant="contained"
            sx={{ flex: 1 }}
            disabled={syncing || state.syncBlocked}
            onClick={() => onSync(item.variantId)}
          >
            {syncing ? 'در حال ارسال…' : 'همگام‌سازی'}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
