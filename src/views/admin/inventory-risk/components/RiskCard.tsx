'use client';

import { Box, Checkbox, Divider, Paper, Stack, Tooltip, Typography } from '@mui/material';

import RiskActions from './RiskActions';
import { RiskBadges } from './RiskBadges';
import {
  INVENTORY_TERMS,
  formatRiskDate,
  numberFormatter,
  type InventoryRiskRow,
} from '../inventory-risk-types';

function Metric({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <Tooltip title={hint} arrow>
      <Box sx={{ textAlign: 'center', flex: 1, minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" display="block">
          {label}
        </Typography>
        <Typography variant="subtitle2" fontWeight={900}>
          {numberFormatter.format(value)}
        </Typography>
      </Box>
    </Tooltip>
  );
}

/**
 * Mobile presentation of one risk row. The desktop table has eight columns,
 * which on a phone collapses into unreadable wrapped text — this keeps the same
 * data as a scannable card with the four numbers on one line.
 */
export default function RiskCard({
  row,
  selected,
  onToggleSelect,
}: {
  row: InventoryRiskRow;
  selected: boolean;
  onToggleSelect: (variantId: string) => void;
}) {
  return (
    <Paper
      elevation={0}
      sx={{
        p: 1.5,
        borderRadius: 2,
        border: 1,
        borderColor: row.riskLevel === 'critical' ? 'error.light' : 'divider',
        bgcolor:
          row.riskLevel === 'critical'
            ? 'rgba(var(--mui-palette-error-mainChannel) / 0.05)'
            : undefined,
      }}
    >
      <Stack spacing={1.1}>
        <Stack direction="row" spacing={1} alignItems="flex-start">
          <Checkbox
            size="small"
            checked={selected}
            onChange={() => onToggleSelect(row.variantId)}
            sx={{ mt: -0.5, ml: -0.5 }}
            inputProps={{ 'aria-label': `انتخاب ${row.title || row.variantId}` }}
          />
          <Box minWidth={0} flex={1}>
            <Typography variant="body2" fontWeight={850} sx={{ overflowWrap: 'anywhere' }}>
              {row.title || 'کالای بدون عنوان'}
            </Typography>
            <Typography variant="caption" color="text.secondary" dir="ltr" display="block">
              {row.barcode || 'N/A'} | {row.sku || 'N/A'}
            </Typography>
          </Box>
        </Stack>

        <RiskBadges row={row} />

        <Stack direction="row" spacing={0.5} divider={<Divider orientation="vertical" flexItem />}>
          <Metric label="اصلی" value={row.baseQuantity} hint={INVENTORY_TERMS.baseQuantity} />
          <Metric label="رزرو" value={row.reservedTotal} hint={INVENTORY_TERMS.reservedTotal} />
          <Metric label="قابل فروش" value={row.quantity} hint={INVENTORY_TERMS.quantity} />
          <Metric
            label="انتظار"
            value={row.expectedAvailable}
            hint={INVENTORY_TERMS.expectedAvailable}
          />
        </Stack>

        <Typography variant="caption" color="text.secondary">
          آخرین تغییر: {formatRiskDate(row.lastStockChangeAt)} · نسخه:{' '}
          {numberFormatter.format(row.inventoryVersion ?? 0)}
        </Typography>

        <RiskActions row={row} fullWidth />
      </Stack>
    </Paper>
  );
}
