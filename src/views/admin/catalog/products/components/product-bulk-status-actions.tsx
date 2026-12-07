'use client';

import { Button } from '@mui/material';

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
      size="small"
      variant={action.variant}
      color={action.color}
      disabled={busy}
      onClick={() => onApply(action.status)}
    >
      {action.label}
    </Button>
  ));
}
