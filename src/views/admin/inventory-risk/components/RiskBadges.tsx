'use client';

import { Badge } from '@/components/ui/badge';

import { INVENTORY_TERMS, numberFormatter, type InventoryRiskRow } from '../inventory-risk-types';

export function RiskLevelChip({ row }: { row: InventoryRiskRow }) {
  const critical = row.riskLevel === 'critical';

  return (
    <Badge
      variant="outline"
      title={INVENTORY_TERMS.riskScore}
      className={
        critical
          ? 'border-destructive/35 bg-destructive/10 text-destructive'
          : 'border-amber-500/35 bg-amber-500/10 text-amber-800'
      }
    >
      {critical ? 'بحرانی' : 'هشدار'} {numberFormatter.format(row.riskScore)}
    </Badge>
  );
}

export function RiskBadges({ row }: { row: InventoryRiskRow }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <RiskLevelChip row={row} />
      {row.overReservedBy > 0 ? (
        <span className="text-xs text-destructive">
          رزرو اضافه: {numberFormatter.format(row.overReservedBy)}
        </span>
      ) : null}
    </div>
  );
}
