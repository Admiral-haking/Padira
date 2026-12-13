'use client';

import { useCallback, useEffect, useState } from 'react';
import { Network, RefreshCw } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
    <pre
      dir="ltr"
      className="max-h-[520px] overflow-auto rounded-lg bg-muted p-4 text-left font-mono text-xs leading-5"
    >
      {JSON.stringify(value, null, 2)}
    </pre>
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

  function handleTabChange(value: string) {
    const nextTab = Number(value);
    setTab(nextTab);
    if (nextTab === 1) void loadData('products');
    if (nextTab === 2) void loadData('orders');
  }

  const connected = health?.state === 'connected';
  const healthClass = connected
    ? 'border-success/40 text-success'
    : health?.state === 'not_configured'
      ? 'border-warning/40 text-warning-foreground'
      : health
        ? 'border-destructive/40 text-destructive'
        : 'text-muted-foreground';
  const healthLabel = connected
    ? 'متصل'
    : health?.state === 'not_configured'
      ? 'نیازمند تنظیم سرور'
      : health
        ? 'نیازمند بررسی'
        : 'در حال بررسی';

  return (
    <main className="container mx-auto max-w-7xl space-y-5 px-4 py-5 md:space-y-6 md:py-10">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Network aria-hidden="true" className="size-5 text-primary" />
            <h1 className="text-2xl font-extrabold">تپسی‌شاپ</h1>
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            سلامت اتصال، کاتالوگ، سفارش‌ها و وب‌هوک فروشگاه پادیرا
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className={healthClass}>
            {healthLabel}
          </Badge>
          <Button type="button" variant="outline" onClick={() => void loadHealth()} disabled={loading}>
            {loading ? <RefreshCw aria-hidden="true" className="animate-spin" /> : null}
            بررسی مجدد
          </Button>
        </div>
      </header>

      {error ? (
        <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
          {error}
        </Alert>
      ) : null}

      {health?.state === 'not_configured' ? (
        <Alert className="border-warning/40 bg-warning/5 leading-7 text-warning-foreground">
          متغیرهای <code dir="ltr">TAPSISHOP_VENDOR_TOKEN</code> و در صورت نیاز{' '}
          <code dir="ltr">TAPSISHOP_WEBHOOK_TOKEN</code> را فقط در secret store سرور تنظیم کنید.
        </Alert>
      ) : null}

      {health ? (
        <Card className="gap-0 rounded-xl border-border p-0 shadow-none">
          <CardContent className="space-y-3 p-4 sm:p-5">
            <CardTitle className="text-base font-bold">وضعیت اتصال</CardTitle>
            <div className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
              <p>
                نشانی سرویس: <span dir="ltr" className="text-foreground">{health.baseUrl || 'تنظیم نشده'}</span>
              </p>
              <p>
                وب‌هوک: <span className="text-foreground">{health.webhookConfigured ? 'تنظیم شده' : 'تنظیم نشده'}</span>
              </p>
            </div>
            {health.provider ? <JsonPanel value={health.provider} /> : null}
          </CardContent>
        </Card>
      ) : null}

      <Tabs value={String(tab)} onValueChange={handleTabChange} className="gap-0">
        <Card className="gap-0 overflow-hidden rounded-xl border-border p-0 shadow-none">
          <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b bg-muted/30 p-2">
            <TabsTrigger value="0">اتصال</TabsTrigger>
            <TabsTrigger value="1">محصولات</TabsTrigger>
            <TabsTrigger value="2">سفارش‌ها</TabsTrigger>
          </TabsList>
          <Separator />
          <CardContent className="p-4 sm:p-5">
            <TabsContent value="1">
              <JsonPanel value={data ?? (loading ? 'در حال دریافت...' : [])} />
            </TabsContent>
            <TabsContent value="2">
              <JsonPanel value={data ?? (loading ? 'در حال دریافت...' : [])} />
            </TabsContent>
          </CardContent>
        </Card>
      </Tabs>
    </main>
  );
}
