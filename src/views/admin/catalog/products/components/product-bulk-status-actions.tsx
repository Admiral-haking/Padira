'use client';

import { Button } from '@/components/ui/button';

import {
  PRODUCT_BULK_STATUS_ACTIONS,
  type ProductBulkStatus,
} from './product-bulk-status-action-config';

type ProductBulkStatusActionsProps = {
  busy: boolean;
  onApply: (status: ProductBulkStatus) => void;
};

export function ProductBulkStatusActions({ busy, onApply }: ProductBulkStatusActionsProps) {
  return PRODUCT_BULK_STATUS_ACTIONS.map((action) => (
    <Button
      key={action.status}
      size="sm"
      variant={
        action.color === 'error'
          ? 'destructive'
          : action.variant === 'contained'
            ? action.color === 'secondary'
              ? 'secondary'
              : 'default'
            : 'outline'
      }
      disabled={busy}
      onClick={() => onApply(action.status)}
    >
      {action.label}
    </Button>
  ));
}
