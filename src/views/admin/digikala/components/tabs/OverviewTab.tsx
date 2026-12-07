'use client';
import { useOverviewTabController } from './OverviewTab.overview-tab-controller';
import { renderOverviewTab } from './OverviewTab.overview-tab-view';

import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  LinearProgress,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import ShoppingCartRoundedIcon from '@mui/icons-material/ShoppingCartRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import MonetizationOnRoundedIcon from '@mui/icons-material/MonetizationOnRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import ShoppingBagRoundedIcon from '@mui/icons-material/ShoppingBagRounded';

import { RefreshButton } from '@/components/refresh';
import {
  toman,
  n,
  callProxy,
  RANGE_OPTIONS,
  type ChartItem,
  type TrendKpi,
} from '../insight-helpers';
import { KpiCard, MiniBarChart } from '../insight-components';

export default function OverviewTab({ vendorId }: { vendorId: string }) {
  const model = useOverviewTabController({ vendorId });
  return renderOverviewTab(model);
}
