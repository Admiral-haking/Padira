import { useActiveOrdersController } from './active-orders.active-orders-controller';
import { renderActiveOrders } from './active-orders.active-orders-view';
import { IDgkOrderResponse } from '@/services/digikala/sync-active-orders';
import { RefreshButton } from '@/components/refresh';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  LinearProgress,
  MenuItem,
  Pagination,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import CancelRoundedIcon from '@mui/icons-material/CancelRounded';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { copyShippingText } from '@/orders/utils/shippingText';
import ListFilterBar from '@/components/admin/list-filter-bar';
import MarketplacePresence, {
  type LinePresence,
} from '@/views/admin/orders/components/MarketplacePresence';
import { PageJumper } from '@/components/search/pagination';
import ZoomableImage from '@/components/zoomable-image';
import { type OrderItem, formatDate, commitmentColor } from './active-orders-helpers';

export default function ActiveOrders({
  vendorId,
  onNavigateTo,
}: {
  vendorId: string;
  onNavigateTo?: (tab: number) => void;
}) {
  const model = useActiveOrdersController({ vendorId, onNavigateTo });
  return renderActiveOrders(model);
}
