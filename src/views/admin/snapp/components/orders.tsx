import { useSnappOrdersController } from './orders.snapp-orders-controller';
import { renderSnappOrders } from './orders.snapp-orders-view';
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
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { RefreshButton } from '@/components/refresh';
import { SnappOrdersResponse } from '@/snapp/api/type';
import { copyShippingText } from '@/orders/utils/shippingText';
import { snappOrderAmount } from '@/snapp/utils/price';
import { includesNormalizedSearch, normalizeSearchText } from '@/utils/text';

export default function SnappOrders({
  vendorId,
  snpVendorId,
}: {
  vendorId: string;
  snpVendorId: string;
}) {
  const model = useSnappOrdersController({ vendorId, snpVendorId });
  return renderSnappOrders(model);
}
