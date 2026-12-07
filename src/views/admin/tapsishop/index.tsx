'use client';

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';

import { axiosRequest, safeJson } from '@/utils/axios-request';

type Health = {
  state?: string;
  configured?: boolean;
  webhookConfigured?: boolean;
  baseUrl?: string;
  provider?: Record<string, unknown> | null;
  error?: string;
};

function JsonPanel({ value }: { value: unknown }) {
  return (
    <Box
      component="pre"
      sx={{
        m: 0,
        p: 2,
        direction: 'ltr',
        textAlign: 'left',
        overflow: 'auto',
        borderRadius: 1.5,
        bgcolor: 'action.hover',
        fontSize: 12,
        maxHeight: 520,
      }}
    >
      {JSON.stringify(value, null, 2)}
    </Box>
  );
}

export default function TapsiShopView() {
  const [tab, setTab] = useState(0);
  const [health, setHealth] = useState<Health | null>(null);
  const [data, setData] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await axiosRequest('/api/tapsishop/health', {
        credentials: 'include',
        cache: 'no-store',
      });
      const payload = await safeJson<Health>(response);
      if (!response.ok) throw new Error(payload.error || 'بررسی اتصال تپسی‌شاپ ناموفق بود.');
      setHealth(payload);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'بررسی اتصال ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, []);

  async function loadData(view: 'products' | 'orders') {
    setLoading(true);
    setError('');
    try {
      const response =
        view === 'products'
          ? await axiosRequest('/api/tapsishop/products?page=1&pageSize=50', {
              credentials: 'include',
              cache: 'no-store',
            })
          : await axiosRequest('/api/tapsishop/orders', {
              method: 'POST',
              credentials: 'include',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ pageNumber: 0, pageSize: 20 }),
            });
      const payload = await safeJson<unknown>(response);
      if (!response.ok) throw new Error('دریافت اطلاعات تپسی‌شاپ ناموفق بود.');
      setData(payload);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'دریافت اطلاعات ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  function handleTabChange(_: unknown, value: number) {
    setTab(value);
    if (value === 1) void loadData('products');
    if (value === 2) void loadData('orders');
  }

  const connected = health?.state === 'connected';

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 } }}>
      <Stack spacing={2.5}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2}>
          <Box>
            <Typography variant="h4" fontWeight={800}>
              تپسی‌شاپ
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              سلامت اتصال، کاتالوگ، سفارش‌ها و وب‌هوک فروشگاه پادیرا
            </Typography>
          </Box>
          <Stack direction="row" gap={1} alignItems="center">
            <Chip
              color={
                connected ? 'success' : health?.state === 'not_configured' ? 'warning' : 'error'
              }
              label={
                connected
                  ? 'متصل'
                  : health?.state === 'not_configured'
                    ? 'نیازمند تنظیم سرور'
                    : 'نیازمند بررسی'
              }
            />
            <Button variant="outlined" onClick={() => void loadHealth()} disabled={loading}>
              بررسی مجدد
            </Button>
          </Stack>
        </Stack>
        {error && <Alert severity="error">{error}</Alert>}
        {health?.state === 'not_configured' && (
          <Alert severity="warning">
            متغیرهای <code>TAPSISHOP_VENDOR_TOKEN</code> و در صورت نیاز{' '}
            <code>TAPSISHOP_WEBHOOK_TOKEN</code> را فقط در secret store سرور تنظیم کنید.
          </Alert>
        )}
        {health && (
          <Card>
            <CardContent>
              <Stack spacing={1}>
                <Typography fontWeight={800}>وضعیت اتصال</Typography>
                <Typography variant="body2" color="text.secondary">
                  نشانی سرویس: {health.baseUrl || 'تنظیم نشده'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  وب‌هوک: {health.webhookConfigured ? 'تنظیم شده' : 'تنظیم نشده'}
                </Typography>
                {health.provider && <JsonPanel value={health.provider} />}
              </Stack>
            </CardContent>
          </Card>
        )}
        <Card>
          <Tabs
            value={tab}
            onChange={handleTabChange}
            variant="scrollable"
            allowScrollButtonsMobile
          >
            <Tab label="اتصال" />
            <Tab label="محصولات" />
            <Tab label="سفارش‌ها" />
          </Tabs>
          <Divider />
          <CardContent>
            {tab > 0 && <JsonPanel value={data ?? (loading ? 'در حال دریافت...' : [])} />}
          </CardContent>
        </Card>
      </Stack>
    </Container>
  );
}
