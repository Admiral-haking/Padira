'use client';
import { useState, useTransition, type MouseEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

import { settleTorobInvoiceAction } from '@/app/admin/orders/[id]/actions';

import { useOrdersTableController } from './OrdersTable.orders-table-controller';
import { renderOrdersTable } from './OrdersTable.orders-table-view';
import type { OrdersTableInvoice } from './orders-table-helpers';

export type { OrdersTableInvoice };

export interface OrdersTableProps {
  invoices: OrdersTableInvoice[];
  page: number;
  pages: number;
  onRefresh?: () => void;
  loading?: boolean;
}

export function TorobSettleButton({
  invoiceId,
  onSettled,
}: {
  invoiceId: string;
  onSettled?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSettle = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (!window.confirm('می خواهید پرداخت ترب این سفارش تسویه شود؟')) {
      return;
    }

    startTransition(async () => {
      setError(null);
      const result = await settleTorobInvoiceAction(invoiceId);
      if (!result.ok) {
        setError('تسویه پرداخت ترب انجام نشد.');
        return;
      }
      onSettled?.();
    });
  };

  return (
    <div className="min-w-0 space-y-1 text-end">
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="border-warning/40 text-warning"
        onClick={handleSettle}
      >
        {isPending ? <Loader2 className="animate-spin" /> : null}
        تسویه
      </Button>
      {error ? (
        <Alert className="max-w-[180px] border-destructive/30 bg-destructive/5 px-2 py-0 text-xs text-destructive">
          {error}
        </Alert>
      ) : null}
    </div>
  );
}

export default function OrdersTable({
  invoices,
  page,
  pages,
  onRefresh,
  loading = false,
}: OrdersTableProps) {
  const model = useOrdersTableController({ invoices, page, pages, onRefresh });
  return renderOrdersTable(model, loading);
}
