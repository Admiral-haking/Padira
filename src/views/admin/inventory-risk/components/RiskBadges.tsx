'use client';

import { Chip, Stack, Tooltip, Typography } from '@mui/material';

import { INVENTORY_TERMS, numberFormatter, type InventoryRiskRow } from '../inventory-risk-types';

export function RiskLevelChip({ row }: { row: InventoryRiskRow }) {
  return (
    <Tooltip title={INVENTORY_TERMS.riskScore} arrow>
      <Chip
        size="small"
        color={row.riskLevel === 'critical' ? 'error' : 'warning'}
        label={`${row.riskLevel === 'critical' ? 'بحرانی' : 'هشدار'} ${numberFormatter.format(row.riskScore)}`}
      />
    </Tooltip>
  );
}

export function RiskBadges({ row }: { row: InventoryRiskRow }) {
  return (
    <Stack spacing={0.5} alignItems="flex-start">
      <RiskLevelChip row={row} />
      {row.overReservedBy > 0 ? (
        <Typography variant="caption" color="error.main">
          رزرو اضافه: {numberFormatter.format(row.overReservedBy)}
        </Typography>
      ) : null}
    </Stack>
  );
}
