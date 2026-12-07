'use client';

import { Alert, Stack, Typography } from '@mui/material';
import AdminDataList, { type DataColumn } from '@/components/admin/data-list';

import RiskActions from './RiskActions';
import { RiskBadges } from './RiskBadges';
import { formatRiskDate, numberFormatter, type InventoryRiskRow } from '../inventory-risk-types';

export default function RiskTable({
  rows,
  selectedIds,
  onToggleRow,
  onToggleAll,
}: {
  rows: InventoryRiskRow[];
  selectedIds: string[];
  allSelected: boolean;
  onToggleRow: (variantId: string) => void;
  onToggleAll: () => void;
}) {
  const columns: DataColumn<InventoryRiskRow>[] = [
    {
      key: 'product',
      header: 'کالا',
      role: 'title',
      width: 320,
      render: (row) => (
        <Stack spacing={0.3}>
          <Typography variant="body2" fontWeight={850} sx={{ overflowWrap: 'anywhere' }}>
            {row.title || 'کالای بدون عنوان'}
          </Typography>
          <Typography variant="caption" color="text.secondary" dir="ltr">
            {row.barcode || 'N/A'} | {row.sku || 'N/A'}
          </Typography>
        </Stack>
      ),
    },
    { key: 'risk', header: 'ریسک', render: (row) => <RiskBadges row={row} /> },
    {
      key: 'base',
      header: 'اصلی',
      align: 'end',
      render: (row) => numberFormatter.format(row.baseQuantity),
    },
    {
      key: 'reserved',
      header: 'رزرو',
      align: 'end',
      render: (row) => numberFormatter.format(row.reservedTotal),
    },
    {
      key: 'sellable',
      header: 'قابل فروش',
      align: 'end',
      render: (row) => numberFormatter.format(row.quantity),
    },
    {
      key: 'expected',
      header: 'انتظار',
      align: 'end',
      render: (row) => numberFormatter.format(row.expectedAvailable),
    },
    {
      key: 'updated',
      header: 'آخرین تغییر',
      role: 'meta',
      render: (row) => (
        <Stack spacing={0.25}>
          <Typography variant="caption">{formatRiskDate(row.lastStockChangeAt)}</Typography>
          <Typography variant="caption" color="text.secondary">
            نسخه: {numberFormatter.format(row.inventoryVersion ?? 0)}
          </Typography>
        </Stack>
      ),
    },
    {
      key: 'actions',
      header: 'عملیات',
      role: 'actions',
      align: 'end',
      render: (row) => <RiskActions row={row} />,
    },
  ];
  return (
    <AdminDataList
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.variantId}
      minWidth={1080}
      caption="فهرست ریسک موجودی"
      emptyState={<Alert severity="success">مورد ریسک باز پیدا نشد.</Alert>}
      selection={{
        selectedIds: new Set(selectedIds),
        selectableIds: rows.map((row) => row.variantId),
        onToggle: (id) => onToggleRow(id),
        onToggleAll,
        getLabel: (id) => `انتخاب ${rows.find((row) => row.variantId === id)?.title || id}`,
      }}
    />
  );
}
