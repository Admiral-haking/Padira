'use client';

import { useCallback, useEffect, useState } from 'react';
import { LoaderCircle, RefreshCw } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type {
  VoiceAgent,
  VoiceCall,
  VoiceProvider,
  VoiceProviderReadiness,
  VoiceReadiness,
} from '@/services/voice-gateway/contracts';
import { axiosRequest, safeJson } from '@/utils/axios-request';
import { CallHistoryCard, isActive, OutboundCallCard, ProviderReadinessCard } from './components';
import VoiceConfigurationCard from './voice-configuration-card';

type StatusPayload = {
  ok?: boolean;
  config?: { configured?: boolean; enabled?: boolean; siteKey?: string | null };
  readiness?: VoiceReadiness | null;
  error?: string;
  code?: string;
};

function getUnavailableReason(
  status: StatusPayload | null,
  readiness: VoiceReadiness | null | undefined,
  selectedProvider: VoiceProviderReadiness | undefined,
) {
  if (!status?.config?.configured) return 'Voice Gateway تنظیم نشده است.';
  if (selectedProvider && !selectedProvider.ready) {
    const reasons: Record<string, string> = {
      ARI_UNAVAILABLE: 'ارتباط با ARI برقرار نیست؛ آدرس و سرویس ARI را بررسی کنید.',
      ARI_AUTH_FAILED: 'احراز هویت ARI ناموفق است؛ نام کاربری و رمز ARI را در پنل بررسی کنید.',
      SIP_ENDPOINT_NOT_CONFIGURED: 'نام endpoint خروجی PJSIP تنظیم نشده است.',
      SIP_ENDPOINT_UNAVAILABLE:
        'endpoint خروجی PJSIP روی Asterisk ساخته نشده است؛ helper امن PJSIP را روی سرور اجرا کنید و سپس تنظیمات را ذخیره کنید.',
      SIP_ENDPOINT_AUTH_FAILED:
        'احراز هویت endpoint خروجی PJSIP ناموفق است؛ تنظیمات SIP/Nexfon را بررسی کنید.',
      SIP_ENDPOINT_TIMEOUT:
        'پاسخ endpoint خروجی PJSIP دیر رسید؛ وضعیت Asterisk و trunk را بررسی کنید.',
      SIP_ENDPOINT_OFFLINE:
        'endpoint خروجی PJSIP ثبت نشده یا آفلاین است؛ registration trunk را بررسی کنید.',
    };
    return (
      reasons[selectedProvider.code ?? ''] ??
      `provider انتخاب‌شده آماده نیست${selectedProvider.code ? ` (${selectedProvider.code})` : ''}.`
    );
  }
  if (readiness?.ok !== true)
    return 'readiness کامل نیست؛ تماس تا آماده‌شدن Mongo، PBX و ضبط غیرفعال است.';
  return '';
}

export default function VoiceCenterView() {
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [calls, setCalls] = useState<VoiceCall[]>([]);
  const [customerNumber, setCustomerNumber] = useState('');
  const [provider, setProvider] = useState<VoiceProvider>('faratamas');
  const [agentId, setAgentId] = useState('');
  const [loading, setLoading] = useState(true);
  const [calling, setCalling] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statusResponse, agentsResponse, callsResponse] = await Promise.all([
        axiosRequest('/api/admin/voice/status', { credentials: 'include', cache: 'no-store' }),
        axiosRequest('/api/admin/voice/agents', { credentials: 'include', cache: 'no-store' }),
        axiosRequest('/api/admin/voice/calls?limit=50', {
          credentials: 'include',
          cache: 'no-store',
        }),
      ]);
      const statusPayload = await safeJson<StatusPayload>(statusResponse);
      const agentsPayload = await safeJson<{ items?: VoiceAgent[]; error?: string; code?: string }>(
        agentsResponse,
      );
      const callsPayload = await safeJson<{ items?: VoiceCall[]; error?: string; code?: string }>(
        callsResponse,
      );
      if (!statusResponse.ok && statusPayload.code !== 'VOICE_GATEWAY_NOT_CONFIGURED')
        throw new Error(statusPayload.error || 'وضعیت gateway خوانده نشد.');
      if (!agentsResponse.ok && agentsPayload.code !== 'VOICE_GATEWAY_NOT_CONFIGURED')
        throw new Error(agentsPayload.error || 'داخلی‌ها خوانده نشدند.');
      if (!callsResponse.ok && callsPayload.code !== 'VOICE_GATEWAY_NOT_CONFIGURED')
        throw new Error(callsPayload.error || 'تاریخچه تماس خوانده نشد.');
      setStatus(statusPayload);
      setAgents(agentsPayload.items ?? []);
      setCalls(callsPayload.items ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'دریافت اطلاعات تماس ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!calls.some((call) => isActive(call.state))) return undefined;
    const timer = window.setInterval(() => void load(), 5_000);
    return () => window.clearInterval(timer);
  }, [calls, load]);

  const readiness = status?.readiness;
  const providers = Object.values(readiness?.providers ?? {}) as VoiceProviderReadiness[];
  const selectedProvider = providers.find((item) => item.provider === provider);
  const capabilities = selectedProvider?.capabilities ?? [];
  const canCall =
    status?.config?.configured === true &&
    readiness?.ok === true &&
    selectedProvider?.ready === true &&
    !calling;
  const unavailableReason = getUnavailableReason(status, readiness, selectedProvider);

  async function startCall() {
    setCalling(true);
    setError('');
    setMessage('');
    try {
      const response = await axiosRequest('/api/admin/voice/calls', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          provider,
          agentId: agentId || undefined,
          customerNumber,
          operationId: crypto.randomUUID(),
          record: true,
        }),
      });
      const payload = await safeJson<VoiceCall & { error?: string }>(response);
      if (!response.ok) throw new Error(payload.error || 'شروع تماس ناموفق بود.');
      setMessage('تماس پذیرفته شد؛ وضعیت تا دریافت هویت provider از همین پنل قابل پیگیری است.');
      setCustomerNumber('');
      await load();
    } catch (callError) {
      setError(callError instanceof Error ? callError.message : 'شروع تماس ناموفق بود.');
    } finally {
      setCalling(false);
    }
  }

  async function action(callId: string, actionName: string) {
    setError('');
    try {
      const response = await axiosRequest(
        `/api/admin/voice/calls/${encodeURIComponent(callId)}/actions`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: actionName }),
        },
      );
      const payload = await safeJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(payload.error || 'عملیات تماس ناموفق بود.');
      await load();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'عملیات تماس ناموفق بود.');
    }
  }

  async function reconcile(callId: string) {
    setError('');
    try {
      const response = await axiosRequest(
        `/api/admin/voice/calls/${encodeURIComponent(callId)}/reconcile`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: '{}',
        },
      );
      const payload = await safeJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(payload.error || 'بررسی مجدد تماس ناموفق بود.');
      await load();
    } catch (reconcileError) {
      setError(
        reconcileError instanceof Error ? reconcileError.message : 'بررسی مجدد تماس ناموفق بود.',
      );
    }
  }

  return (
    <main dir="rtl" className="container mx-auto max-w-7xl space-y-5 px-4 py-5 md:space-y-6 md:py-10">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold">مرکز تماس</h1>
          <p className="max-w-4xl text-sm leading-7 text-muted-foreground">
            تماس خروجی، وضعیت provider، تاریخچه و قابلیت‌های قابل استفاده؛ کلیدها و رمز SIP هرگز
            به مرورگر ارسال نمی‌شوند.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>
          {loading ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <RefreshCw aria-hidden="true" />}
          {loading ? 'در حال خواندن…' : 'به‌روزرسانی'}
        </Button>
      </header>

      {error ? (
        <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
          {error}
        </Alert>
      ) : null}
      {message ? (
        <Alert className="border-success/40 bg-success/5 text-success">{message}</Alert>
      ) : null}
      {!status?.config?.configured ? (
        <Alert className="border-warning/40 bg-warning/5 leading-7 text-warning-foreground">
          {unavailableReason || 'تنظیمات Voice Gateway کامل نیست.'} متغیرهای secret فقط روی سرور
          تنظیم شوند.
        </Alert>
      ) : null}
      {status?.config?.configured && readiness && !readiness.ok ? (
        <Alert className="border-primary/20 bg-primary/[0.04] leading-7 text-muted-foreground">
          Gateway پاسخ می‌دهد اما هنوز برای تماس کامل آماده نیست؛ readiness فقط پس از آماده‌شدن
          Mongo، PBX و recording store سبز می‌شود.
        </Alert>
      ) : null}

      <ProviderReadinessCard providers={providers} capabilities={capabilities} />
      <VoiceConfigurationCard />
      <OutboundCallCard
        provider={provider}
        providerName={provider === 'faratamas' ? 'فراتماس' : 'Asterisk/Nexfon'}
        agents={agents}
        customerNumber={customerNumber}
        agentId={agentId}
        calling={calling}
        canCall={canCall}
        unavailableReason={unavailableReason}
        onCustomerNumberChange={setCustomerNumber}
        onAgentChange={setAgentId}
        onProviderChange={setProvider}
        onStartCall={() => void startCall()}
      />
      <CallHistoryCard
        calls={calls}
        loading={loading}
        onAction={(callId, actionName) => void action(callId, actionName)}
        onReconcile={(callId) => void reconcile(callId)}
      />
    </main>
  );
}
