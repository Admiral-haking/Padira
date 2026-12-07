'use client';

import Link from 'next/link';
import { Button, Stack } from '@mui/material';
import { HistoryRounded } from '@mui/icons-material';

import type { InventoryRiskRow } from '../inventory-risk-types';

export default function RiskActions({
  row,
  fullWidth = false,
}: {
  row: InventoryRiskRow;
  fullWidth?: boolean;
}) {
  return (
    <Stack
      direction="row"
      spacing={0.75}
      justifyContent={fullWidth ? 'stretch' : 'flex-end'}
      sx={fullWidth ? { '& > *': { flex: 1 } } : undefined}
    >
      <Button
        size="small"
        component={Link}
        href={`/admin/inventory-events/${row.variantId}`}
        target="_blank"
        startIcon={<HistoryRounded />}
      >
        تاریخچه
      </Button>
      <Button
        size="small"
        color="error"
        component={Link}
        href={`/admin/catalog/variants?q=${encodeURIComponent(row.barcode || row.sku || row.variantId)}`}
      >
        اصلاح
      </Button>
    </Stack>
  );
}
