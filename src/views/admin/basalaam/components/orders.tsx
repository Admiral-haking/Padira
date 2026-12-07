import { useBslOrdersController } from './orders.bsl-orders-controller';
import { renderBslOrders } from './orders.bsl-orders-view';
import Orderly from '@/components/orderly';
import { Get } from '@/services/http/client';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { RefreshButton } from '@/components/refresh';
import { BslVendorOrdersResponse } from '@/services/basalaam/orders';
import { BslOrderDetails } from './order-details';
import { includesNormalizedSearch, normalizeSearchText } from '@/utils/text';
import { copyShippingText } from '@/orders/utils/shippingText';

/**
 * Maps Basalam order status IDs to MUI Chip colors.
 * Based on observed Basalam status IDs:
 * - 3739: جدید (New/Waiting for confirmation)
 * - 3237: تایید شده (Confirmed/Waiting for shipping)
 * Other statuses are mapped by keyword matching on the title.
 */
export function statusColor(
  statusId?: number,
  statusTitle?: string,
): 'info' | 'warning' | 'success' | 'error' | 'default' | 'primary' | 'secondary' {
  // Map by known status IDs
  if (statusId) {
    switch (statusId) {
      case 3739:
        return 'info'; // جدید (New)
      case 3237:
        return 'warning'; // تایید شده / در انتظار ارسال
      case 3242:
        return 'success'; // تحویل شده (Delivered)
      case 3429:
        return 'error'; // لغو شده (Canceled)
      case 3240:
        return 'primary'; // ارسال شده (Shipped)
    }
  }

  // Fallback: map by title keywords
  const title = (statusTitle || '').toLowerCase();
  if (
    title.includes('لغو') ||
    title.includes('کنسل') ||
    title.includes('return') ||
    title.includes('refund')
  )
    return 'error';
  if (
    title.includes('تحویل') ||
    title.includes('دریافت') ||
    title.includes('complete') ||
    title.includes('delivered')
  )
    return 'success';
  if (title.includes('ارسال') || title.includes('shipped') || title.includes('post'))
    return 'primary';
  if (
    title.includes('جدید') ||
    title.includes('new') ||
    title.includes('pending') ||
    title.includes('در انتظار تایید')
  )
    return 'info';
  if (
    title.includes('تایید') ||
    title.includes('confirm') ||
    title.includes('processing') ||
    title.includes('در حال')
  )
    return 'warning';

  return 'default';
}

export default function BslOrders({ vendorId }: { vendorId: string }) {
  const model = useBslOrdersController({ vendorId });
  return renderBslOrders(model);
}
