import { useBslOrderDetailsController } from './order-details.bsl-order-details-controller';
import { renderBslOrderDetails } from './order-details.bsl-order-details-view';
import { BslOrderDetailsResponse } from '@/services/basalaam/order-details';
import { BSL_TRANSPORT_LABELS, BSL_TRANSPORTS } from '@/basalaam/constants/route';
import { Get, PATCH, POST } from '@/services/http/client';
import {
  Box,
  Button,
  Divider,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { copyShippingText } from '@/orders/utils/shippingText';

export function BslOrderDetails({
  order_id,
  vendorId,
  items,
  refresh,
}: {
  order_id: number;
  vendorId: string;
  items: any[];
  refresh: VoidFunction;
}) {
  const model = useBslOrderDetailsController({ order_id, vendorId, items, refresh });
  return renderBslOrderDetails(model);
}
