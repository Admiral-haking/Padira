'use client';

import { axiosRequest } from '@/utils/axios-request';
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

export function useHolooHomeViewController() {
  const [status, setStatus] = useState<Status | null>(null);
  const [checking, setChecking] = useState(false);
  const [tab, setTab] = useState(0);
  const [stockLimit, setStockLimit] = useState({
    enabled: false,
    source: 'holoo' as 'holoo' | 'warehouse',
    blockUnknown: false,
  });
  const [savingConfig, setSavingConfig] = useState(false);

  const checkStatus = useCallback(async () => {
    setChecking(true);
    try {
      const res = await axiosRequest('/api/holoo/status', { credentials: 'same-origin' });
      setStatus(await res.json());
    } catch {
      setStatus({ configured: false, connected: false, message: 'بررسی وضعیت ناموفق بود.' });
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  useEffect(() => {
    axiosRequest('/api/holoo/config', { credentials: 'same-origin' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.stockLimit) setStockLimit(data.stockLimit);
      })
      .catch(() => undefined);
  }, []);

  async function saveStockLimit(next: typeof stockLimit) {
    setStockLimit(next);
    setSavingConfig(true);
    try {
      const res = await axiosRequest('/api/holoo/config', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stockLimit: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'ذخیره تنظیمات ناموفق بود');
      if (data?.stockLimit) setStockLimit(data.stockLimit);
    } catch {
      checkStatus();
    } finally {
      setSavingConfig(false);
    }
  }

  const connected = status?.connected;

  return {
    status,
    setStatus,
    checking,
    setChecking,
    tab,
    setTab,
    stockLimit,
    setStockLimit,
    savingConfig,
    setSavingConfig,
    checkStatus,
    saveStockLimit,
    connected,
  };
}
