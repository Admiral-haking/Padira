'use client';
import { useHolooHomeViewController } from './index.holoo-home-view-controller';
import { renderHolooHomeView } from './index.holoo-home-view-view';

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  AccountBalanceRounded,
  CheckCircleRounded,
  ErrorRounded,
  RefreshRounded,
} from '@mui/icons-material';
import { useCallback, useEffect, useState } from 'react';

import { type Status } from './types';
import { ReportsTab } from './tabs/ReportsTab';
import { StoreInvoicesTab, SyncInvoicePanel } from './tabs/StoreInvoicesTab';
import { CustomersTab } from './tabs/CustomersTab';
import { ProductsTab } from './tabs/ProductsTab';
import { ProductMappingTab } from './tabs/ProductMappingTab';
import { SalesDocsTab } from './tabs/SalesDocsTab';
import { PaymentsTab } from './tabs/PaymentsTab';
import { InvoicesTab } from './tabs/InvoicesTab';
import { ReconcileTab } from './tabs/ReconcileTab';

export default function HolooHomeView() {
  const model = useHolooHomeViewController();
  return renderHolooHomeView(model);
}
