'use client';
import { useState, useTransition, type MouseEvent } from 'react';
import { Alert, Button, CircularProgress, Stack } from '@mui/material';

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
    <Stack spacing={0.5} alignItems="flex-end" sx={{ minWidth: 0 }}>
      <Button
        size="small"
        variant="outlined"
        color="warning"
        onClick={handleSettle}
        sx={{ minHeight: 30, px: 1.25 }}
        startIcon={isPending ? <CircularProgress color="inherit" size={14} /> : null}
      >
        تسویه
      </Button>
      {error ? (
        <Alert
          severity="error"
          sx={{ py: 0, px: 1, maxWidth: 180, '& .MuiAlert-message': { p: 0 } }}
        >
          {error}
        </Alert>
      ) : null}
    </Stack>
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
