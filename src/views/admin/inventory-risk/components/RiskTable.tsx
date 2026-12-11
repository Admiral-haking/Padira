'use client';

import AdminDataList, { type DataColumn } from '@/components/admin/data-list';
import { Alert } from '@/components/ui/alert';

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
        <div className="grid gap-1">
          <span className="break-words text-sm font-bold">{row.title || 'کالای بدون عنوان'}</span>
          <span className="text-xs text-muted-foreground" dir="ltr">
            {row.barcode || 'N/A'} | {row.sku || 'N/A'}
          </span>
        </div>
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
        <div className="grid gap-1 text-xs">
          <span>{formatRiskDate(row.lastStockChangeAt)}</span>
          <span className="text-muted-foreground">
            نسخه: {numberFormatter.format(row.inventoryVersion ?? 0)}
          </span>
        </div>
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
      emptyState={
        <Alert className="border-emerald-500/30 bg-emerald-500/5 text-emerald-800">
          مورد ریسک باز پیدا نشد.
        </Alert>
      }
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
