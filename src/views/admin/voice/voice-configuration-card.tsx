'use client';

import { useCallback, useEffect, useState } from 'react';
import { LoaderCircle, RefreshCw, Save, ShieldCheck } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { axiosRequest, safeJson } from '@/utils/axios-request';
import {
  emptyForm,
  formFromConfig,
  numberOrUndefined,
  VoiceConfigurationFields,
  type SafeConfig,
  type UpdateVoiceConfig,
  type VoiceConfigForm,
} from './voice-configuration-fields';

export default function VoiceConfigurationCard() {
  const [form, setForm] = useState<VoiceConfigForm>(emptyForm);
  const [safeConfig, setSafeConfig] = useState<SafeConfig>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [messageSeverity, setMessageSeverity] = useState<'success' | 'warning'>('success');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await axiosRequest('/api/admin/voice/config', {
        credentials: 'include',
        cache: 'no-store',
      });
      const payload = await safeJson<{ config?: SafeConfig; error?: string; code?: string }>(
        response,
      );
      if (!response.ok)
        throw new Error(payload.error || payload.code || 'تنظیمات مرکز تماس خوانده نشد.');
      const nextConfig = payload.config ?? {};
      setSafeConfig(nextConfig);
      setForm(formFromConfig(nextConfig));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'تنظیمات مرکز تماس خوانده نشد.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const update: UpdateVoiceConfig = (section, patch) => {
    setForm((current) => ({ ...current, [section]: { ...current[section], ...patch } }));
  };

  async function save() {
    setSaving(true);
    setError('');
    setMessage('');
    setMessageSeverity('success');
    const patch = {
      asterisk: {
        baseUrl: form.asterisk.baseUrl || undefined,
        username: form.asterisk.username || undefined,
        ...(form.asterisk.password ? { password: form.asterisk.password } : {}),
        application: form.asterisk.application || undefined,
        allowInsecureLocal: form.asterisk.allowInsecureLocal,
        timeoutMs: numberOrUndefined(form.asterisk.timeoutMs),
      },
      nexfon: {
        enabled: form.nexfon.enabled,
        sipDomain: form.nexfon.sipDomain || undefined,
        transport: form.nexfon.transport,
        port: numberOrUndefined(form.nexfon.port),
        localPort: numberOrUndefined(form.nexfon.localPort),
        username: form.nexfon.username || undefined,
        ...(form.nexfon.password ? { password: form.nexfon.password } : {}),
        callerId: form.nexfon.callerId || undefined,
        outboundPrefix: form.nexfon.outboundPrefix || undefined,
        extension: form.nexfon.extension || undefined,
        endpointName: form.nexfon.endpointName || undefined,
        directOutbound: form.nexfon.directOutbound,
        codecs: form.nexfon.codecs || undefined,
        dtmfMode: form.nexfon.dtmfMode,
        displayName: form.nexfon.displayName || undefined,
        registrationExpirySeconds: numberOrUndefined(form.nexfon.registrationExpirySeconds),
      },
      faratamas: {
        enabled: form.faratamas.enabled,
        baseUrl: form.faratamas.baseUrl || undefined,
        ...(form.faratamas.apiKey ? { apiKey: form.faratamas.apiKey } : {}),
        ...(form.faratamas.webhookSecret ? { webhookSecret: form.faratamas.webhookSecret } : {}),
        from: form.faratamas.from || undefined,
        timeoutMs: numberOrUndefined(form.faratamas.timeoutMs),
      },
    };
    try {
      const response = await axiosRequest('/api/admin/voice/config', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const payload = await safeJson<{
        ok?: boolean;
        config?: SafeConfig;
        error?: string;
        note?: string;
        applied?: boolean;
      }>(response);
      if (!response.ok || !payload.ok)
        throw new Error(payload.error || 'ذخیرهٔ تنظیمات مرکز تماس ناموفق بود.');
      const nextConfig = payload.config ?? safeConfig;
      setSafeConfig(nextConfig);
      setForm(formFromConfig(nextConfig));
      setMessageSeverity(payload.applied === false ? 'warning' : 'success');
      setMessage(payload.note || 'تنظیمات ذخیره و مقدارهای قابل reload اعمال شدند.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'ذخیرهٔ تنظیمات ناموفق بود.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="gap-0 rounded-xl border-border p-0 shadow-none">
      <CardHeader className="flex flex-col justify-between gap-3 border-b px-4 py-4 sm:flex-row sm:items-start sm:px-5">
        <div className="space-y-2">
          <CardTitle className="text-base font-bold">پیکربندی مرکز تماس</CardTitle>
          <CardDescription className="max-w-3xl text-sm leading-7">
            همهٔ اطلاعات ARI، SIP/Nexfon و فراتماس را از پنل وارد کنید. مقدارهای معتبر ذخیره
            می‌شوند؛ قابلیت پشتیبانی‌نشده فعال نمی‌شود.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void load()}
          disabled={loading || saving}
          className="shrink-0"
        >
          {loading ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <RefreshCw aria-hidden="true" />}
          بازخوانی
        </Button>
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        <Alert className="border-warning/40 bg-warning/5 leading-7 text-warning-foreground">
          <ShieldCheck aria-hidden="true" className="me-2 inline size-4 align-[-3px]" />
          رمز ARI، رمز SIP، API key و secret وب‌هوک فقط به‌صورت جایگزینی وارد می‌شوند؛ مقدار فعلی
          هرگز به مرورگر برنمی‌گردد. اطلاعات در Voice Gateway رمزنگاری می‌شود.
        </Alert>
        {error ? (
          <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
            {error}
          </Alert>
        ) : null}
        {message ? (
          <Alert
            role={messageSeverity === 'warning' ? 'status' : 'status'}
            className={
              messageSeverity === 'warning'
                ? 'border-warning/40 bg-warning/5 text-warning-foreground'
                : 'border-success/40 bg-success/5 text-success'
            }
          >
            {message}
          </Alert>
        ) : null}
        <VoiceConfigurationFields form={form} safeConfig={safeConfig} update={update} />
        <Button
          type="button"
          onClick={() => void save()}
          disabled={loading || saving}
          className="min-h-12"
        >
          {saving ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Save aria-hidden="true" />}
          {saving ? 'در حال ذخیره…' : 'ذخیره و اعمال تنظیمات تماس'}
        </Button>
      </CardContent>
    </Card>
  );
}
