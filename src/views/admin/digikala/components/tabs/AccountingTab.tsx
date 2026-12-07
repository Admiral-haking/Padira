'use client';
import { useAccountingTabController } from './AccountingTab.accounting-tab-controller';
import { renderAccountingTab } from './AccountingTab.accounting-tab-view';

import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  IconButton,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import MonetizationOnRoundedIcon from '@mui/icons-material/MonetizationOnRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import AccountBalanceWalletRoundedIcon from '@mui/icons-material/AccountBalanceWalletRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import { useEffect, useRef, useState } from 'react';

import { RefreshButton } from '@/components/refresh';
import {
  exportCsv,
  toman,
  n,
  callProxy,
  pickFinancialAmount,
  type InvoiceRow,
} from '../insight-helpers';
import { KpiCard } from '../insight-components';
import InvoiceDetailsDialog from './InvoiceDetailsDialog';

export default function AccountingTab({ vendorId }: { vendorId: string }) {
  const model = useAccountingTabController({ vendorId });
  return renderAccountingTab(model);
}
