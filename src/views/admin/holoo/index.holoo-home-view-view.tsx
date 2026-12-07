'use client';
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

import type { useHolooHomeViewController } from './index.holoo-home-view-controller';

type Model = ReturnType<typeof useHolooHomeViewController>;

export function renderHolooHomeView(model: Model) {
  const {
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
  } = model;
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100, mx: 'auto' }}>
      <Stack direction="row" spacing={1.5} alignItems="center" mb={3}>
        <AccountBalanceRounded color="primary" />
        <Typography variant="h5" fontWeight={700}>
          حسابداری هلو
        </Typography>
      </Stack>

      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
          >
            <Stack spacing={1}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography fontWeight={600}>وضعیت اتصال:</Typography>
                {checking ? (
                  <CircularProgress size={18} />
                ) : connected ? (
                  <Chip icon={<CheckCircleRounded />} color="success" size="small" label="متصل" />
                ) : (
                  <Chip
                    icon={<ErrorRounded />}
                    color={status?.configured ? 'error' : 'warning'}
                    size="small"
                    label={status?.configured ? 'اتصال ناموفق' : 'تنظیم نشده'}
                  />
                )}
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {status?.message}
              </Typography>
              {status?.baseUrl && (
                <Typography variant="caption" color="text.secondary">
                  {status.baseUrl} • دیتابیس: {status.dbname}
                </Typography>
              )}
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={stockLimit.enabled}
                      disabled={savingConfig}
                      onChange={(_, checked) => saveStockLimit({ ...stockLimit, enabled: checked })}
                    />
                  }
                  label="سقف موجودی"
                />
                <TextField
                  select
                  size="small"
                  label="منبع سقف"
                  value={stockLimit.source}
                  disabled={savingConfig || !stockLimit.enabled}
                  onChange={(e) =>
                    saveStockLimit({
                      ...stockLimit,
                      source: e.target.value === 'warehouse' ? 'warehouse' : 'holoo',
                      blockUnknown:
                        e.target.value === 'warehouse' ? false : stockLimit.blockUnknown,
                    })
                  }
                  sx={{ minWidth: 160 }}
                >
                  <MenuItem value="holoo">هلو فقط اگر موجودی آن قابل اعتماد است</MenuItem>
                  <MenuItem value="warehouse">سیستم انبارداری</MenuItem>
                </TextField>
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={stockLimit.blockUnknown}
                      disabled={
                        savingConfig || !stockLimit.enabled || stockLimit.source === 'warehouse'
                      }
                      onChange={(_, checked) =>
                        saveStockLimit({ ...stockLimit, blockUnknown: checked })
                      }
                    />
                  }
                  label="کالای نامشخص = سقف صفر"
                />
              </Stack>
              {stockLimit.enabled && stockLimit.source === 'warehouse' && (
                <Alert severity="warning" sx={{ py: 0.25 }}>
                  سیستم انبارداری مستقل هنوز اضافه نشده؛ تا زمان اتصال آن، این منبع سقف واقعی اعمال
                  نمی‌کند.
                </Alert>
              )}
              {stockLimit.enabled && stockLimit.source === 'holoo' && (
                <Alert severity="warning" sx={{ py: 0.25 }}>
                  اگر موجودی‌های قدیمی هلو با سند افتتاحیه اشتباه ثبت شده‌اند، این منبع را برای سقف
                  فروش استفاده نکنید.
                </Alert>
              )}
            </Stack>
            <Button
              variant="outlined"
              startIcon={<RefreshRounded />}
              onClick={checkStatus}
              disabled={checking}
            >
              بررسی مجدد
            </Button>
          </Stack>
          {status && !status.configured && (
            <Alert severity="info" sx={{ mt: 2 }}>
              متغیرهای محیطی <code>HOLOO_BASE_URL</code>، <code>HOLOO_USERNAME</code>،{' '}
              <code>HOLOO_PASSWORD</code> و <code>HOLOO_DBNAME</code> را در پیکربندی سایت تنظیم
              کنید.
            </Alert>
          )}
        </CardContent>
      </Card>

      <SyncInvoicePanel disabled={!connected} />

      <Card variant="outlined">
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          variant="scrollable"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label="داشبورد" />
          <Tab label="فاکتورهای فروشگاه" />
          <Tab label="طرف‌حساب‌ها" />
          <Tab label="کالاها" />
          <Tab label="نگاشت کالاها" />
          <Tab label="اسناد مالی" />
          <Tab label="اسناد فروش" />
          <Tab label="فاکتورهای هلو" />
          <Tab label="سلامت کالاها" />
        </Tabs>
        <CardContent>
          {!connected ? (
            <Typography color="text.secondary" textAlign="center" py={4}>
              برای مشاهده اطلاعات، ابتدا اتصال به هلو برقرار شود.
            </Typography>
          ) : tab === 0 ? (
            <ReportsTab />
          ) : tab === 1 ? (
            <StoreInvoicesTab />
          ) : tab === 2 ? (
            <CustomersTab />
          ) : tab === 3 ? (
            <ProductsTab />
          ) : tab === 4 ? (
            <ProductMappingTab />
          ) : tab === 5 ? (
            <PaymentsTab />
          ) : tab === 6 ? (
            <SalesDocsTab />
          ) : tab === 7 ? (
            <InvoicesTab />
          ) : (
            <ReconcileTab />
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
