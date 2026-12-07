'use client';
import { useTrackingController } from './index.tracking-controller';
import { renderTracking } from './index.tracking-view';

import {
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  Grid,
  LinearProgress,
  List,
  ListItem,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  MenuItem,
  Pagination,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ITRackServiceIdType, TrackingListResponse } from './type';
import { useRouter, useSearchParams } from 'next/navigation';
import { getTrackServiceLabel, TrackServiceIcon } from './utils/service-utils';
import { normalizeServiceAmount } from './utils/amount';
import { PageJumper } from '@/components/search/pagination';
import Orderly from '@/components/orderly';
import Link from 'next/link';
import { RefreshButton } from '@/components/refresh';
import SellMetrics from './components/metric';
import TrackingDetailsDialog from './components/TrackingDetailsDialog';
import { purple } from '@mui/material/colors';
import { PATCH } from '@/services/http/client';
import { buildShippingCopyText } from '@/orders/utils/shippingText';
import {
  dateFormatter,
  orderStatusLabels,
  statusToFa,
  trackingCodesOf,
  parseJalaliDateToIso,
  formatJalaliQueryDate,
  type IStatistic,
  colors,
  names,
  amounts,
} from './tracking-helpers';

export default function Tracking() {
  const model = useTrackingController();
  return renderTracking(model);
}
