'use client';
import { usePageController } from './index.page-controller';
import { renderPage } from './index.page-view';

import {
  Alert,
  Avatar,
  Box,
  Chip,
  Container,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Paper,
  Skeleton,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  ShoppingBag as ShoppingBagIcon,
  LocalShipping as LocalShippingIcon,
  PeopleAlt as PeopleAltIcon,
  MoreHoriz as MoreHorizIcon,
  RefreshOutlined as RefreshOutlinedIcon,
} from '@mui/icons-material';
import { DateTime } from 'luxon';
import useRequestCache from '@/hooks/use-request-cache';
import { useMemo, useState } from 'react';
import {
  currencyFormatter,
  percentFormatter,
  dateFormatter,
  fetchDashboard,
  statusIntentions,
  formatSeriesLabel,
  formatOrderTimestamp,
  clampRate,
  TEHRAN_ZONE,
  type TrendRange,
  type DashboardResponse,
  type StatCardItem,
  type AccentKey,
} from './dashboard-helpers';

export default function Page() {
  const model = usePageController();
  return renderPage(model);
}
