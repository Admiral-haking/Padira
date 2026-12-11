'use client';

import Link from 'next/link';
import { History } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { InventoryRiskRow } from '../inventory-risk-types';

export default function RiskActions({
  row,
  fullWidth = false,
}: {
  row: InventoryRiskRow;
  fullWidth?: boolean;
}) {
  return (
    <div className={`flex items-center gap-2 ${fullWidth ? '[&>*]:flex-1' : 'justify-end'}`}>
      <Button asChild size="sm" variant="outline">
        <Link href={`/admin/inventory-events/${row.variantId}`} target="_blank">
          <History aria-hidden="true" />
          تاریخچه
        </Link>
      </Button>
      <Button asChild size="sm" variant="destructive">
        <Link
          href={`/admin/catalog/variants?q=${encodeURIComponent(row.barcode || row.sku || row.variantId)}`}
        >
          اصلاح
        </Link>
      </Button>
    </div>
  );
}
