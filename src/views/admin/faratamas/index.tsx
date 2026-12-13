'use client';

import { useCallback, useEffect, useState } from 'react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { axiosRequest, safeJson } from '@/utils/axios-request';
import { FaratamasCallList, FaratamasJsonPanel, type CallItem } from './faratamas-call-list';

export default function FaratamasView() {
  const [tab, setTab] = useState(0);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [calls, setCalls] = useState<CallItem[]>([]);
  const [live, setLive] = useState<unknown>(null);
  const [extensions, setExtensions] = useState<unknown>(null);
  const [warning, setWarning] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);

  const loadCalls = useCallback(async () => {
    setLoading(true);
    setError('');
    setWarning('');
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (from.trim()) params.set('from', from.trim());
      if (to.trim()) params.set('to', to.trim());
      const response = await axiosRequest(`/api/admin/faratamas/calls?${params}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const payload = await safeJson<{
        items?: CallItem[];
        warning?: string;
        error?: string;
      }>(response);
      if (!response.ok) throw new Error(payload.error || 'دریافت تماس‌ها ناموفق بود.');
      setCalls(payload.items ?? []);
      setWarning(payload.warning ?? '');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'دریافت تماس‌ها ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    void axiosRequest('/api/admin/faratamas/status', { credentials: 'include' })
      .then((response) => safeJson<{ data?: { apiConfigured?: boolean } }>(response))
      .then((payload) => setConfigured(payload.data?.apiConfigured === true))
      .catch(() => setConfigured(false));
    void loadCalls();
  }, [loadCalls]);

  async function loadSecondary(view: 'live' | 'extensions') {
    setLoading(true);
    setError('');
    try {
      const endpoint =
        view === 'live' ? '/api/admin/faratamas/live-calls' : '/api/admin/faratamas/extensions';
      const response = await axiosRequest(endpoint, { credentials: 'include', cache: 'no-store' });
      const payload = await safeJson<{
        data?: unknown;
        extensions?: unknown;
        stats?: unknown;
        error?: string;
      }>(response);
      if (!response.ok) throw new Error(payload.error || 'دریافت اطلاعات فراتماس ناموفق بود.');
      if (view === 'live') setLive(payload.data ?? []);
      else setExtensions({ extensions: payload.extensions, stats: payload.stats });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'دریافت اطلاعات فراتماس ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }

  function changeTab(value: string) {
    const nextTab = Number(value);
    setTab(nextTab);
    if (nextTab === 1 && live === null) void loadSecondary('live');
    if (nextTab === 2 && extensions === null) void loadSecondary('extensions');
  }

  const configuredClass = configured
    ? 'border-success/40 text-success'
    : 'border-warning/40 text-warning-foreground';

  return (
    <main className="container mx-auto max-w-7xl space-y-5 px-4 py-5 md:space-y-6 md:py-10">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold">تماس‌های فراتماس</h1>
          <p className="text-sm leading-7 text-muted-foreground">
            گزارش تماس، تماس‌های زنده، داخلی‌ها و ضبط‌ها؛ کلید API فقط روی سرور نگهداری می‌شود.
          </p>
        </div>
        <Badge variant="outline" className={configuredClass}>
          {configured ? 'اتصال تنظیم شده' : 'نیازمند تنظیم env'}
        </Badge>
      </header>

      {!configured ? (
        <Alert className="border-warning/40 bg-warning/5 leading-7 text-warning-foreground">
          برای فعال‌شدن خواندن داده‌ها، متغیرهای <code dir="ltr">FARATAMAS_API_KEY</code> و{' '}
          <code dir="ltr">FARATAMAS_WEBHOOK_SECRET</code> را فقط در secret store سرور تنظیم کنید.
        </Alert>
      ) : null}
      {warning ? (
        <Alert className="border-primary/20 bg-primary/[0.04] text-muted-foreground">{warning}</Alert>
      ) : null}
      {error ? (
        <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
          {error}
        </Alert>
      ) : null}

      <Card className="gap-0 overflow-hidden rounded-xl border-border p-0 shadow-none">
        <Tabs value={String(tab)} onValueChange={changeTab} className="gap-0">
          <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b bg-muted/30 p-2">
            <TabsTrigger value="0">تماس‌ها</TabsTrigger>
            <TabsTrigger value="1">تماس‌های زنده</TabsTrigger>
            <TabsTrigger value="2">داخلی‌ها</TabsTrigger>
          </TabsList>
          <Separator />
          <CardContent className="p-4 sm:p-5">
            <TabsContent value="0">
              <FaratamasCallList
                calls={calls}
                from={from}
                to={to}
                loading={loading}
                onFromChange={setFrom}
                onToChange={setTo}
                onRefresh={() => void loadCalls()}
              />
            </TabsContent>
            <TabsContent value="1">
              <FaratamasJsonPanel value={live} fallback={[]} />
            </TabsContent>
            <TabsContent value="2">
              <FaratamasJsonPanel value={extensions} fallback={{}} />
            </TabsContent>
          </CardContent>
        </Tabs>
      </Card>
    </main>
  );
}
