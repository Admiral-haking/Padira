'use client';

import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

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
    <div title={hint} className="min-w-0 flex-1 text-center">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="text-sm font-black">{numberFormatter.format(value)}</div>
    </div>
  );
}

/** Mobile card representation of one inventory risk row. */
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
    <Card
      className={cn(
        'grid gap-3 p-3',
        row.riskLevel === 'critical' && 'border-destructive/35 bg-destructive/[0.03]',
      )}
    >
      <div className="flex min-w-0 items-start gap-2">
        <Checkbox
          checked={selected}
          onChange={() => onToggleSelect(row.variantId)}
          aria-label={`انتخاب ${row.title || row.variantId}`}
          className="mt-1 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div className="break-words text-sm font-bold">{row.title || 'کالای بدون عنوان'}</div>
          <div className="mt-1 text-xs text-muted-foreground" dir="ltr">
            {row.barcode || 'N/A'} | {row.sku || 'N/A'}
          </div>
        </div>
      </div>

      <RiskBadges row={row} />

      <div className="flex items-center gap-2">
        <Metric label="اصلی" value={row.baseQuantity} hint={INVENTORY_TERMS.baseQuantity} />
        <Separator orientation="vertical" className="h-9" />
        <Metric label="رزرو" value={row.reservedTotal} hint={INVENTORY_TERMS.reservedTotal} />
        <Separator orientation="vertical" className="h-9" />
        <Metric label="قابل فروش" value={row.quantity} hint={INVENTORY_TERMS.quantity} />
        <Separator orientation="vertical" className="h-9" />
        <Metric
          label="انتظار"
          value={row.expectedAvailable}
          hint={INVENTORY_TERMS.expectedAvailable}
        />
      </div>

      <div className="text-xs text-muted-foreground">
        آخرین تغییر: {formatRiskDate(row.lastStockChangeAt)} · نسخه:{' '}
        {numberFormatter.format(row.inventoryVersion ?? 0)}
      </div>

      <RiskActions row={row} fullWidth />
    </Card>
  );
}
