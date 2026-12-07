'use client';
import { useSalesReportsTabController } from './SalesReportsTab.sales-reports-tab-controller';
import { renderSalesReportsTab } from './SalesReportsTab.sales-reports-tab-view';

import { Box, Button, Chip, Divider, Skeleton, Stack, Typography } from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { RefreshButton } from '@/components/refresh';
import { exportCsv, callProxy, RANGE_OPTIONS, type SalesReportItem } from '../insight-helpers';

export default function SalesReportsTab({ vendorId }: { vendorId: string }) {
  const model = useSalesReportsTabController({ vendorId });
  return renderSalesReportsTab(model);
}
